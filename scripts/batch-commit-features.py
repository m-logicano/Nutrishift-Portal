import argparse
import json
import os
import subprocess
import sys
from datetime import datetime

DEFAULT_MANIFEST_PATH = os.path.join('scratch', 'commits_manifest_batch5.json')
DEFAULT_LOG_FILE = os.path.join('project-docs', 'git-commit-progress.log')
TEMP_MSG_FILE = os.path.join('scratch', 'CURRENT_COMMIT_MSG.txt')
STAGE_CHUNK_SIZE = 30


def run_cmd(args):
    """Execute a subprocess command and return (returncode, stdout, stderr)."""
    result = subprocess.run(
        args,
        capture_output=True,
        text=True,
        encoding='utf-8',
        errors='replace',
    )
    return result.returncode, result.stdout.strip(), result.stderr.strip()


def log_line(log_f, message, level='INFO'):
    """Write a timestamped line to stdout and the persistent progress log."""
    stamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    formatted = f'[{stamp}] [{level}] {message}'
    print(formatted)
    log_f.write(formatted + '\n')
    log_f.flush()


def load_manifest(manifest_path):
    """Load and validate the JSON commit manifest."""
    if not os.path.exists(manifest_path):
        raise FileNotFoundError(f'Manifest file not found: {manifest_path}')
    with open(manifest_path, 'r', encoding='utf-8') as f:
        return json.load(f)


def build_commit_message(commit_data):
    """Construct a Conventional Commit message with per-file change descriptions."""
    subject = commit_data['subject']
    summary = commit_data['summary']
    files = commit_data['files']
    lines = [subject, '', summary, '', f'Files committed ({len(files)}):']
    for entry in files:
        status = entry.get('status', '??')
        path = entry['path']
        desc = entry.get('description', '').strip()
        if not desc:
            raise ValueError(f'Missing file description for {path} in commit {commit_data["id"]}')
        lines.append(f' - [{status}] {path}: {desc}')
    return '\n'.join(lines)


def validate_manifest_safety(manifest, start_at, log_f):
    """Ensure no excluded files are in commits and git index starts clean."""
    excluded_paths = {e['path'] for e in manifest.get('excluded_files', [])}
    seen = set()
    for commit in manifest['commits']:
        if commit['id'] < start_at:
            continue
        for entry in commit['files']:
            p = entry['path']
            if p in excluded_paths:
                raise RuntimeError(f'Excluded file {p} appears in commit {commit["id"]}')
            if p in seen:
                raise RuntimeError(f'Duplicate file {p} across commits')
            seen.add(p)

    code, staged, err = run_cmd(['git', 'diff', '--cached', '--name-only'])
    if code != 0:
        raise RuntimeError(f'Failed to inspect git index: {err}')
    if staged:
        raise RuntimeError(f'Git staging area is not clean before run: {staged}')
    log_line(log_f, f'Verified manifest safety: {len(seen)} files queued, {len(excluded_paths)} excluded.')


def stage_commit_files(commit_entries, log_f):
    """Stage commit files in chunks, handling additions, modifications, and deletions."""
    paths = [e['path'] for e in commit_entries]
    for i in range(0, len(paths), STAGE_CHUNK_SIZE):
        chunk = paths[i:i + STAGE_CHUNK_SIZE]
        code, _, err = run_cmd(['git', 'add', '-A', '--'] + chunk)
        if code != 0:
            log_line(log_f, f'Failed staging chunk starting at index {i}: {err}', 'ERROR')
            return False
    return True


def execute_single_commit(commit, idx, total, dry_run, log_f):
    """Validate, stage, and commit one feature group."""
    cid = commit['id']
    subject = commit['subject']
    entries = commit['files']
    msg = build_commit_message(commit)

    log_line(log_f, '------------------------------------------------------------')
    log_line(log_f, f'Step [{idx:02d}/{total:02d}] Commit {cid:02d}: {subject} ({len(entries)} files)')

    missing = [e['path'] for e in entries if e.get('status') != 'D' and not os.path.exists(e['path'])]
    if missing:
        log_line(log_f, f'Missing non-deleted files on disk: {missing[:5]}', 'ERROR')
        return False

    if dry_run:
        log_line(log_f, f'[DRY-RUN] Verified {len(entries)} files; message has {len(msg.splitlines())} lines.')
        return True

    if not stage_commit_files(entries, log_f):
        return False

    os.makedirs(os.path.dirname(TEMP_MSG_FILE), exist_ok=True)
    with open(TEMP_MSG_FILE, 'w', encoding='utf-8') as mf:
        mf.write(msg)

    code, _, err = run_cmd(['git', 'commit', '-F', TEMP_MSG_FILE])
    if code != 0:
        log_line(log_f, f'Commit {cid:02d} failed: {err}', 'ERROR')
        return False

    _, commit_hash, _ = run_cmd(['git', 'rev-parse', '--short', 'HEAD'])
    log_line(log_f, f'Committed {commit_hash}: {subject}', 'SUCCESS')
    return True


def execute_commits(manifest_path, log_file, dry_run=True, start_at=1):
    """Run all manifest commits in sequence with progress logging."""
    manifest = load_manifest(manifest_path)
    commits = [c for c in manifest['commits'] if c['id'] >= start_at]
    total = len(commits)
    os.makedirs(os.path.dirname(log_file) or '.', exist_ok=True)

    with open(log_file, 'a', encoding='utf-8') as log_f:
        log_f.write('\n============================================================\n')
        log_f.write(f'NutriShift Portal - Automated Feature Commit Run\n')
        log_f.write(f'Started At: {datetime.now().strftime("%Y-%m-%d %H:%M:%S")} | Mode: {"DRY-RUN" if dry_run else "EXECUTE"}\n')
        log_f.write(f'Manifest: {manifest_path} | Commits: {total}\n')
        log_f.write('============================================================\n')

        validate_manifest_safety(manifest, start_at, log_f)

        for excl in manifest.get('excluded_files', []):
            log_line(log_f, f'Excluded [{excl.get("status", "?")}]: {excl["path"]} ({excl["reason"]})')

        for idx, commit in enumerate(commits, 1):
            if not execute_single_commit(commit, idx, total, dry_run, log_f):
                return False

        _, remaining, _ = run_cmd(['git', 'status', '--short'])
        log_line(log_f, '============================================================')
        log_line(log_f, f'Remaining git status entries:\n{remaining or "(clean)"}')
        if not dry_run:
            _, recent, _ = run_cmd(['git', 'log', '-n', str(min(total, 40)), '--oneline'])
            log_line(log_f, f'Committed history:\n{recent}')
        log_line(log_f, f'Completed {"Dry Run" if dry_run else "Execution"} successfully.', 'SUCCESS')

    if os.path.exists(TEMP_MSG_FILE):
        os.remove(TEMP_MSG_FILE)
    return True


def parse_args():
    """Parse CLI arguments for manifest path, log file, mode, and resume index."""
    parser = argparse.ArgumentParser(description='Automated feature-grouped git commit runner')
    parser.add_argument('--manifest', default=DEFAULT_MANIFEST_PATH, help='Path to JSON commits manifest')
    parser.add_argument('--log-file', default=DEFAULT_LOG_FILE, help='Path to progress log file')
    parser.add_argument('--execute', action='store_true', help='Actually stage and commit (default is dry-run)')
    parser.add_argument('--start-at', type=int, default=1, help='Start from commit id N')
    return parser.parse_args()


if __name__ == '__main__':
    args = parse_args()
    ok = execute_commits(
        manifest_path=args.manifest,
        log_file=args.log_file,
        dry_run=not args.execute,
        start_at=args.start_at,
    )
    sys.exit(0 if ok else 1)
