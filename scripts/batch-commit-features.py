import os
import sys
import json
import subprocess
from datetime import datetime

MANIFEST_PATH = os.path.join(os.path.dirname(__file__), '..', 'scratch', 'commits_manifest.json')
LOG_FILE = "git-commits-progress.log"
TEMP_MSG_FILE = os.path.join(os.path.dirname(__file__), '..', 'scratch', 'CURRENT_COMMIT_MSG.txt')

def load_manifest():
    with open(MANIFEST_PATH, 'r', encoding='utf-8') as f:
        return json.load(f)

def run_cmd(args):
    result = subprocess.run(args, capture_output=True, text=True, encoding='utf-8', errors='replace')
    return result.returncode, result.stdout.strip(), result.stderr.strip()

def build_commit_message(commit_data):
    subject = commit_data["subject"]
    summary = commit_data["summary"]
    files = commit_data["files"]
    
    body_lines = [
        subject,
        "",
        summary,
        "",
        f"Files committed ({len(files)}):"
    ]
    for f in files:
        status = f.get("status", "??")
        path = f["path"]
        desc = f.get("description", "Feature implementation file")
        body_lines.append(f" - [{status}] {path}: {desc}")
        
    return "\n".join(body_lines)

def execute_commits(dry_run=True):
    manifest = load_manifest()
    commits = manifest["commits"]
    total = len(commits)
    
    print(f"{'='*70}")
    print(f"AUTOMATED GIT COMMIT RUNNER - {'DRY RUN' if dry_run else 'EXECUTION MODE'}")
    print(f"Total Commits: {total}")
    print(f"Total Excluded Files: {len(manifest['excluded_files'])}")
    print(f"{'='*70}\n")
    
    os.makedirs(os.path.dirname(TEMP_MSG_FILE), exist_ok=True)
    
    with open(LOG_FILE, 'a', encoding='utf-8') as log_f:
        log_f.write(f"\n--- Commit Run: {datetime.now().isoformat()} (Mode: {'DRY RUN' if dry_run else 'EXECUTE'}) ---\n")
        
        for idx, c in enumerate(commits, 1):
            cid = c["id"]
            subject = c["subject"]
            files = [f["path"] for f in c["files"]]
            msg = build_commit_message(c)
            
            print(f"[{idx:02d}/{total:02d}] Commit {cid:02d}: {subject} ({len(files)} files)")
            log_f.write(f"[{idx:02d}/{total:02d}] Commit {cid:02d}: {subject} ({len(files)} files)\n")
            
            # Check file existence
            missing = [f for f in files if not os.path.exists(f) and c["files"][files.index(f)]["status"] != 'D']
            if missing:
                print(f"  WARNING: {len(missing)} files missing on disk: {missing[:3]}")
                log_f.write(f"  WARNING missing: {missing}\n")
                
            if not dry_run:
                # Stage files in chunks of 30 to avoid command line limits
                chunk_size = 30
                for i in range(0, len(files), chunk_size):
                    chunk = files[i:i+chunk_size]
                    code, out, err = run_cmd(['git', 'add', '--'] + chunk)
                    if code != 0:
                        print(f"  ERROR staging files: {err}")
                        log_f.write(f"  ERROR staging: {err}\n")
                        return False
                
                # Write commit message to file and commit with -F
                with open(TEMP_MSG_FILE, 'w', encoding='utf-8') as mf:
                    mf.write(msg)
                    
                code, out, err = run_cmd(['git', 'commit', '-F', TEMP_MSG_FILE])
                if code != 0:
                    print(f"  ERROR committing: {err}")
                    log_f.write(f"  ERROR committing: {err}\n")
                    return False
                else:
                    _, commit_hash, _ = run_cmd(['git', 'rev-parse', '--short', 'HEAD'])
                    print(f"  --> SUCCESS: {commit_hash} ({subject[:60]}...)")
                    log_f.write(f"  SUCCESS: {commit_hash}\n")
            else:
                print(f"  [DRY-RUN] Would stage {len(files)} files and commit with -F ({len(msg.splitlines())} lines).")
                log_f.write(f"  [DRY-RUN] Staged {len(files)} files.\n")

    if os.path.exists(TEMP_MSG_FILE):
        try:
            os.remove(TEMP_MSG_FILE)
        except Exception:
            pass

    print(f"\n{'='*70}")
    print(f"Completed {'Dry Run' if dry_run else 'Execution'}. Progress logged to {LOG_FILE}.")
    print(f"{'='*70}\n")
    return True

if __name__ == '__main__':
    dry_run = True
    if len(sys.argv) > 1 and sys.argv[1] == '--execute':
        dry_run = False
    success = execute_commits(dry_run=dry_run)
    sys.exit(0 if success else 1)
