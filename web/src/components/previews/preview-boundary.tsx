import { Component, type ReactNode } from 'react'

export type PreviewBoundaryProps = { fallback: ReactNode; children: ReactNode }

export class PreviewBoundary extends Component<PreviewBoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
