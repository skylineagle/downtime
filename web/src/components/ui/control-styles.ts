// Tailwind utilities shared by controls that render different native elements.
export const textButton = `link text-(--ink2) underline decoration-(--line2) underline-offset-[0.1875rem]
  [transition:color_0.15s,_text-decoration-color_0.15s,_opacity_0.12s] active:opacity-[0.6] hover:text-(--ink) hover:decoration-(--ink)
  [&.sm]:text-[0.875rem] [&.danger]:text-(--danger) disabled:opacity-[0.5]`

export const iconButton = `icon min-w-8.5 h-8.5 rounded-(--r) text-(--mute) inline-grid place-items-center
  [transition:background_0.15s,_color_0.15s,_opacity_0.15s,_transform_0.12s_var(--ease-enter)]
  [&:active:not(:disabled)]:[transform:scale(0.92)] [&_svg]:w-4 [&_svg]:h-4 [&:hover:not(:disabled)]:bg-(--soft)
  [&:hover:not(:disabled)]:text-(--ink) disabled:opacity-[0.35] disabled:cursor-default`

export const segmentedControl = `seg relative isolate [&_button.on]:text-(--bg) [&_button[aria-pressed=true]]:text-(--bg)
  [&_button[aria-selected=true]]:text-(--bg) inline-flex border
  border-(--line2) rounded-(--r) p-[0.1875rem] gap-[2px] flex-wrap bg-(--panel) [&_button]:py-[0.3125rem]
  [&_button]:px-3 [&_button]:rounded-[0.375rem] [&_button]:text-[0.875rem] [&_button]:text-(--mute)
  [&_button]:inline-flex [&_button]:items-center [&_button]:gap-1.5
  [&_button]:[transition:background_0.15s,_color_0.2s,_transform_0.12s_var(--ease-enter)] [&_button:active]:[transform:scale(0.97)]
  [&_button:hover:not(.on):not([aria-pressed=true]):not([aria-selected=true])]:text-(--ink)
  [&_button:hover:not(.on):not([aria-pressed=true]):not([aria-selected=true])]:bg-(--soft) [&.full]:flex
  [&.full_button]:flex-1 [&.full_button]:justify-center [&.full_button]:py-[0.4375rem] [&.full_button]:px-2
  [.f>&:not(.full,.sev-seg)]:self-start`

export const segmentedIndicator = `bg-(--ink) rounded-[0.375rem]`

export const fieldGroup = `f flex flex-col gap-1.5 mb-5.5 min-w-0 [&>span]:font-[500] [&>span]:text-[0.9375rem] [&>label]:font-[500]
  [&>label]:text-[0.9375rem] [&>span_small]:font-[400] [&>label_small]:font-[400] [&.bad_input]:border-(--danger)`

export const searchField = `search [flex:1_1_15rem] relative flex items-center [&_svg]:absolute [&_svg]:start-[0.75rem]
  [&_svg]:text-(--mute) [&_svg]:pointer-events-none [&_svg]:w-4 [&_svg]:h-4 [&_input]:ps-9`

export const pageHeading = `pagehead mb-7 [&_h1]:[font:var(--h1)] [&_h1]:tracking-[var(--h1ls)] [&_h1]:text-balance [&_h1]:wrap-anywhere
  [&_.muted]:mt-1.5 [@media(max-width:47.5em)]:[&_h1]:text-[1.5625rem]`

export const chipStyles = `chip inline-flex items-center gap-1 [padding-block:0.1875rem] [padding-inline:0.75rem_0.25rem] border
  border-(--line2) rounded-(--pill) text-[0.9375rem] bg-(--panel) min-h-8 max-w-full
  [&:not(:has(.x))]:px-[0.75rem]`

export const noticeStyles = `note [animation:dt-enter_var(--t-page)_var(--ease-enter)] py-3 px-4 bg-(--soft) rounded-(--r) text-[0.9375rem] text-(--ink2) [&.warn-note]:bg-(--acc-soft)
  [&.warn-note]:text-(--ink)`

export const personRow = `person [.wsum_&]:grid-cols-[1.75rem_minmax(0,_1fr)_auto] [.wsum_&]:[grid-template-areas:'av_name_st'_'av_sub_sub']
  [.wsum_&]:[gap:0_0.625rem] [.wsum_&]:py-[0.4375rem] [.wsum_&]:px-0 [.wsum_&]:items-baseline grid
  grid-cols-[2rem_1fr_auto] gap-3 items-center py-2.5 px-0 [@media(max-width:43.75em)]:grid-cols-[2rem_1fr_auto]`

export const buttonRow = `btns flex flex-wrap gap-2 items-center mt-5`

export const avatarStyles = `av [.wsum_.person>&]:[grid-area:av] [.wsum_.person>&]:self-center [.wsum_&]:w-7 [.wsum_&]:h-7
  [.wsum_&]:text-[0.71875rem] w-8 h-8 rounded-[50%] bg-(--soft) grid place-items-center text-[0.78125rem]
  font-[600] text-(--ink2) flex-none`

export const overlapWarning = `ovl [animation:dt-enter_var(--t-page)_var(--ease-enter)] block [font-style:normal] text-[0.875rem] text-(--acc) mt-[0.1875rem] [&::before]:content-['⚠_']
  [&::before]:text-[0.75rem]`

export const timeBlank = `blank text-[1.3125rem] font-[600] leading-[1.35] tabular-nums px-1 whitespace-nowrap
  text-[color-mix(in_srgb,var(--acc)_80%,var(--ink))] [border-bottom:1px_dashed_currentColor] [transition:background_0.15s]
  hover:bg-(--acc-soft) data-[state=open]:bg-(--acc-soft) data-[state=open]:[border-bottom-style:solid]
  aria-invalid:text-(--danger)`

export const choiceChip = `min-h-8 px-3 rounded-(--pill) border border-(--line2) bg-(--panel) text-[0.875rem] tabular-nums
  [transition:background_0.15s,color_0.15s,border-color_0.15s,transform_0.12s_var(--ease-enter)] active:[transform:scale(0.97)]
  hover:bg-(--soft) aria-pressed:bg-(--ink) aria-pressed:text-(--bg) aria-pressed:border-(--ink)`

export const windowLayout = `win grid grid-cols-[auto_minmax(0,_1fr)_auto] items-center gap-3.5`

export const windowMiddle = `win-mid grid [justify-items:center] gap-[0.4375rem] min-w-0 text-center leading-[1.25] [&_small]:text-(--mute)
  [&_small]:text-[0.875rem] [&_b]:font-[600]`

export const windowArrow = `win-line relative w-full h-[0.5625rem] [&::before]:content-[''] [&::before]:absolute
            [&::before]:[inset:0.25rem_0_auto] [&::before]:h-[1px] [&::before]:bg-(--line2) [&::after]:content-['']
            [&::after]:absolute [&::after]:end-[1px] [&::after]:top-[0.0625rem] [&::after]:w-[0.4375rem]
            [&::after]:h-[0.4375rem] [&::after]:border-solid [&::after]:border-(--mute) [&::after]:[border-width:1.5px_1.5px_0_0]
            [&::after]:[transform:rotate(45deg)] [[dir=rtl]_&::after]:[transform:rotate(-135deg)]`

export const windowEnd = `win-end [&:first-child_.cal-page>i]:bg-(--ink) [&:first-child_.cal-page>i]:text-(--bg)
  [&:first-child_.cal-page>i]:border-(--ink) grid [justify-items:center] gap-2 text-[1.3125rem] font-[600]
  leading-[1]`

export const calendarDay = `cal-page block w-19 flex-none border border-(--line2) rounded-[0.75rem] overflow-hidden text-center
  whitespace-nowrap [&>i]:block [&>i]:py-1 [&>i]:px-0 [&>i]:[border-bottom:1px_solid_var(--line)]
  [&>i]:bg-(--soft) [&>i]:text-(--ink2) [&>i]:text-[0.8125rem] [&>i]:font-[600] [&>i]:[font-style:normal]
  [&>i]:leading-[1.35] [&>b]:block [&>b]:pt-[0.4375rem] [&>b]:text-[1.8125rem] [&>b]:font-[600] [&>b]:leading-[1]
  [&>b]:tabular-nums [&>small]:block [&>small]:[padding:0.125rem_0_0.375rem] [&>small]:text-(--mute)
  [&>small]:text-[0.8125rem] [&>small]:leading-[1.35]
  [button.no-date_&]:[transition:border-color_0.15s,_background_0.15s]
  [@media(hover:hover)]:[button.no-date:hover_&]:border-(--mute)
  [@media(hover:hover)]:[button.no-date:hover_&]:bg-(--soft) [.no-date_&]:w-14 [.no-date_&]:[border-style:dashed]
  [.no-date_&>i]:h-3.5 [.no-date_&>i]:p-0 [.no-date_&>i]:[border-bottom-style:dashed]
  [.no-date_&>i]:[background:none] [.no-date_&>b]:[padding:0.375rem_0_0.4375rem] [.no-date_&>b]:text-[1.375rem]
  [.no-date_&>b]:text-(--mute)`

export const listRow = `row [.rows>li>&]:grid [.rows>li>&]:grid-cols-[1fr_auto] [.rows>li>&]:[gap:0.25rem_1.25rem]
  [.rows>li>&]:items-center [.rows>li>&]:py-3.5 [.rows>li>&]:px-1
  [.rows>li>&]:[border-bottom:1px_solid_var(--line)] [.rows>li>&]:[transition:background_0.15s]
  [.rows>li>&]:w-full [.rows>li>&]:text-start
  [.rows>li>&:hover]:[background:color-mix(in_srgb,_var(--soft)_60%,_transparent)] [.rows>li>&:active]:[background:var(--soft)]
  [@media(max-width:43.75em)]:[.rows>li>&]:grid-cols-[1fr]
  [@media(max-width:43.75em)]:[.rows>li>&]:[padding-inline:0]`

export const pickerBox = `ppbox [max-height:min(22.5rem,_50dvh)] overflow-auto mt-2 [margin-inline:-0.5rem] [&_.pop-h]:mx-[0.5rem]`

export const pickerList = `pplist [animation:dt-fade_0.15s_ease-out] [&_button:focus-visible]:[outline:2px_solid_var(--acc)] [&_button:focus-visible]:[outline-offset:-2px]
  [&_button]:flex [&_button]:gap-2.5 [&_button]:items-center [&_button]:w-full [&_button]:text-start
  [&_button]:py-[0.4375rem] [&_button]:px-2 [&_button]:rounded-(--r) [&_button:hover:not(:disabled)]:bg-(--soft)
  [&_button:focus-visible]:bg-(--soft) [&_button:disabled]:opacity-[0.5] [&_button:disabled]:cursor-default
  [&_button]:[transition:background_0.12s,_opacity_0.15s] [&_button:active:not(:disabled)]:bg-(--hover)`

export const filterSelect = `fsel w-auto min-w-0 [flex:0_1_auto] max-w-50 text-(--ink2) [&.set]:border-(--ink) [&.set]:text-(--ink)
  [@media(max-width:43.75em)]:[flex:1_1_40%] [@media(max-width:43.75em)]:max-w-none`

export const backLink = `back inline-flex gap-1.5 items-center text-(--mute) text-[0.9375rem] mb-6 py-1 px-0 hover:text-(--ink)
  [transition:color_0.15s] [&_.flip]:inline-block [&_.flip]:[transition:translate_0.2s_var(--ease-enter)]
  [@media(hover:hover)_and_(prefers-reduced-motion:no-preference)]:[&:hover_.flip]:[translate:calc(var(--start)*-0.1875rem)]`

export const disclosure = `[interpolate-size:allow-keywords] [&::details-content]:h-0 [&::details-content]:opacity-[0]
  [&::details-content]:overflow-clip [&::details-content]:[overflow-clip-margin:0.25rem]
  [&::details-content]:[transition:height_0.22s_var(--ease-enter),_opacity_0.18s,_content-visibility_0.22s_allow-discrete]
  [&[open]::details-content]:h-auto [&[open]::details-content]:opacity-[1]
  [@media(prefers-reduced-motion:reduce)]:[&::details-content]:[transition:none]`
