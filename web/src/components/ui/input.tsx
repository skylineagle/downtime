import { fieldSurface } from "./field-styles"
import * as React from "react"
import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        fieldSurface,
        "h-11 min-w-0 py-2 file:border-0 file:bg-transparent file:font-medium w-full px-3.5 text-base md:text-[15px] placeholder:text-muted-foreground disabled:bg-input/50 dark:disabled:bg-input/80",
        className
      )}
      {...props}
    />
  )
}

export { Input }
