import { cva } from "class-variance-authority";

/**
 * Button styles, kept out of the client component so server components can
 * style links as buttons: <Link className={buttonVariants()} />.
 */
export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap select-none",
    // Phones: every button is at least 44px tall.
    "max-md:min-h-11",
    "font-mono font-medium leading-none rounded-none border no-underline",
    "transition-[color,background-color,border-color,transform] duration-fast ease-out",
    // Sink on press. Reduced motion keeps the color change only; a disabled button never moves.
    "motion-safe:active:translate-y-px disabled:!translate-y-0 data-[disabled]:!translate-y-0",
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
    "disabled:cursor-not-allowed disabled:opacity-50 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
    "[&_svg]:size-4 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        /** The one main action on a screen. */
        primary:
          "border-accent bg-accent text-accent-fg hover:bg-accent/85 active:bg-accent/75",
        /** Everyday actions. */
        secondary:
          "border-line bg-chrome text-fg hover:border-line-strong hover:bg-chrome/70 active:bg-pane",
        /** Low-emphasis actions inside panes and toolbars. */
        ghost:
          "border-transparent bg-transparent text-fg-muted hover:bg-chrome hover:text-fg active:bg-chrome/70",
        /** Irreversible actions. */
        danger:
          "border-ansi-red/70 bg-transparent text-ansi-red hover:bg-ansi-red/10 active:bg-ansi-red/20",
      },
      size: {
        sm: "h-7 px-2.5 text-xs",
        md: "h-9 px-3.5 text-sm",
        lg: "h-11 px-5 text-base",
        icon: "size-9 p-0 text-sm max-md:min-w-11",
      },
      /** Wraps the label in brackets, like a TUI button: [ run ]. */
      bracketed: {
        true: "before:content-['['] before:text-fg-subtle after:content-[']'] after:text-fg-subtle",
        // Step up 1px on hover. The 1px strip under the button keeps the pointer on it while raised
        // (no flicker at its bottom edge); a bracketed button needs ::after for its bracket, so it stays put.
        false: "relative motion-safe:hover:-translate-y-px after:absolute after:inset-x-0 after:top-full after:h-px after:content-['']",
      },
    },
    compoundVariants: [
      { variant: "primary", bracketed: true, className: "before:text-accent-fg/70 after:text-accent-fg/70" },
    ],
    defaultVariants: {
      variant: "secondary",
      size: "md",
      bracketed: false,
    },
  },
);
