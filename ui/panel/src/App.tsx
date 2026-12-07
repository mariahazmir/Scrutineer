import { useEffect, useState } from 'react';
import Lozenge from '@atlaskit/lozenge';
import Spinner from '@atlaskit/spinner';
import { call } from './api';

// Phase 1 hello-world. Replaced by the readiness panel in T040–T043.
export default function App() {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    call<{ message: string }>('getHello')
      .then((res) => (res.ok ? setMessage(res.data.message) : setError(res.error.message)))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  if (error) return <Lozenge appearance="removed">Error: {error}</Lozenge>;
  if (!message) return <Spinner size="medium" label="Loading Scrutineer" />;
  return (
    <p>
      <Lozenge appearance="success">Hello</Lozenge> {message}
    </p>
  );
}
