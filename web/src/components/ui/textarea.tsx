import { fieldSurface } from "./field-styles"
import * as React from "react"
import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        fieldSurface,
        "flex field-sizing-content min-h-24 py-3 w-full px-3.5 text-base md:text-[15px] placeholder:text-muted-foreground disabled:bg-input/50 dark:disabled:bg-input/80",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
