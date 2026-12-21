import { useState, type FC, type ReactNode } from 'react'
import { Navigate } from 'react-router'

export type EditGateProps = {
  allowed: boolean
  fallback: string
  children: ReactNode
}

export const EditGate: FC<EditGateProps> = ({ allowed, fallback, children }) => {
  const [allowedAtOpen] = useState(allowed)
  return allowedAtOpen ? children : <Navigate to={fallback} replace />
}
