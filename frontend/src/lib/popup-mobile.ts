// Shared <sm bottom-sheet overrides for anchored Base UI popups (menu/select/popover).
// The positioner sets inline coordinates, so override with !important (Tailwind v4 suffix `!`).
export const mobileSheetPositioner =
  "max-sm:inset-x-0! max-sm:bottom-0! max-sm:top-auto! max-sm:transform-none! max-sm:w-full! max-sm:z-[600]!";

export const mobileSheetPopup =
  "max-sm:w-full! max-sm:min-w-0! max-sm:max-h-[72svh]! max-sm:overflow-y-auto! max-sm:rounded-t-[22px]! max-sm:rounded-b-none! max-sm:z-[600]! max-sm:before:block max-sm:before:mx-auto max-sm:before:mb-2.5 max-sm:before:h-1 max-sm:before:w-10 max-sm:before:rounded-full max-sm:before:bg-border max-sm:pb-[calc(0.5rem+env(safe-area-inset-bottom))]";
