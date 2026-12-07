import Heading from '@atlaskit/heading';
import Lozenge from '@atlaskit/lozenge';

// Phase 1 placeholder. The settings page (project, ready status, definitions, presets) is
// built in Phase 5 (T057–T063). The jira:adminPage module is registered in T059.
export default function App() {
  return (
    <main>
      <Heading size="large">Scrutineer settings</Heading>
      <p>
        <Lozenge appearance="inprogress">Coming soon</Lozenge> Definitions of ready will be set
        up here.
      </p>
    </main>
  );
}
