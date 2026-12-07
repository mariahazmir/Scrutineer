import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
  stack: string | null;
}

/**
 * Last line of defence: if any component throws while rendering, show the error instead of
 * an empty panel (an unmounted tree makes Jira collapse the panel to zero height).
 * Plain elements only, so this still renders if the design system itself is what failed.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, stack: null };

  static getDerivedStateFromError(error: Error): State {
    return { error, stack: null };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Scrutineer panel crashed', error, info.componentStack);
    // The first few frames name the component that failed (readable in development builds).
    const stack = (info.componentStack ?? '').trim().split('\n').slice(0, 4).join('\n');
    this.setState({ stack: stack || null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div role="alert" style={{ padding: 8, fontFamily: 'sans-serif', fontSize: 14 }}>
        <strong>Scrutineer could not display this panel.</strong>
        <p style={{ margin: '4px 0' }}>
          Reload the page. If it keeps happening, report this error:
        </p>
        <code style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>
          {error.name}: {error.message}
          {this.state.stack ? `\n${this.state.stack}` : ''}
        </code>
      </div>
    );
  }
}
