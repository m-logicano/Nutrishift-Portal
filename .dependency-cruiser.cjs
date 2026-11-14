/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'workflows-domain-isolation',
      comment: 'src/modules/workflows is domain-agnostic infrastructure and cannot import from domain modules',
      severity: 'error',
      from: {
        path: '^src/modules/workflows'
      },
      to: {
        path: '^src/modules/(?!workflows)'
      }
    },
    {
      name: 'communications-domain-isolation',
      comment: 'src/modules/communications cannot import from notifications or other domain modules',
      severity: 'error',
      from: {
        path: '^src/modules/communications'
      },
      to: {
        path: '^src/modules/(?!communications|workflows/domain/contracts)'
      }
    },
    {
      name: 'notifications-workflows-isolation',
      comment: 'src/modules/notifications cannot depend on workflow implementation internals',
      severity: 'error',
      from: {
        path: '^src/modules/notifications'
      },
      to: {
        path: '^src/modules/workflows/(?!domain/contracts)'
      }
    },
    {
      name: 'notifications-communications-contract-isolation',
      comment: 'src/modules/notifications may only depend on communications domain contracts, never application or infrastructure internals',
      severity: 'error',
      from: {
        path: '^src/modules/notifications'
      },
      to: {
        path: '^src/modules/communications/(application|infrastructure)'
      }
    },
    {
      name: 'workflow-actions-singleton-isolation',
      comment: 'Domain workflow-actions must only import from workflows domain contracts, never from workflows application singletons or infrastructure',
      severity: 'error',
      from: {
        path: '^src/modules/[^/]+/application/.*workflow-actions'
      },
      to: {
        path: '^src/modules/workflows/(application|infrastructure)'
      }
    },
    {
      name: 'no-spec-imports',
      comment: 'Domain modules in src/modules must not import from specs/ directory',
      severity: 'error',
      from: {
        path: '^src/modules'
      },
      to: {
        path: '^specs/'
      }
    }
  ],
  options: {
    doNotFollow: {
      path: 'node_modules'
    },
    tsPreCompilationDeps: true,
    tsConfig: {
      fileName: 'tsconfig.json'
    }
  }
};
