import { Component, type ReactNode } from 'react';

interface Props {
  moduleTitle: string;
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ModuleErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('[ModuleErrorBoundary]', this.props.moduleTitle, error);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="module-error">
          <p>{this.props.moduleTitle} 渲染异常</p>
          <button onClick={() => this.setState({ error: null })}>重试</button>
        </div>
      );
    }
    return this.props.children;
  }
}
