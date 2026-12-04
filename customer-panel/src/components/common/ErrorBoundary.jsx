import { Component } from 'react';
export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <main className="empty-state"><h1>A little pause in the kitchen</h1><p>Something didn’t load correctly. Please refresh to try again.</p><button className="button" onClick={() => window.location.reload()}>Refresh page</button></main> : this.props.children; }
}
