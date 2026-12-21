import { Component, type ReactNode } from 'react'

export interface EggBoundaryProps {
  children: ReactNode
  onFail: () => void
}

interface EggBoundaryState {
  failed: boolean
}

export class EggBoundary extends Component<EggBoundaryProps, EggBoundaryState> {
  state: EggBoundaryState = { failed: false }

  static getDerivedStateFromError(): EggBoundaryState {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onFail()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}
