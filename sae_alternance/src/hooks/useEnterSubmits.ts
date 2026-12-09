import { useEffect, type DependencyList, type RefObject } from "react";

// Enter submits from any field, bypassing whatever blocks the browser's
// implicit submission (autofilled fields, date pickers, focus quirks).
// Attached imperatively (not as a JSX prop) so the listener does not sit
// on a non-interactive element.
//
// deps: the useEffect dependency list. Provide it when the referenced <form>
// is recreated (e.g. a step change in Register) so the listener re-attaches to
// the new node; defaults to [] for a stable form like Login.
export function useEnterSubmits(
    formRef: RefObject<HTMLFormElement | null>,
    deps: DependencyList = [],
): void {
    useEffect(() => {
        const form = formRef.current;
        if (form === null) return;

        const onKeyDown = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement;
            if (
                event.key === "Enter" &&
                !event.shiftKey &&
                target.tagName !== "BUTTON" &&
                target.tagName !== "TEXTAREA"
            ) {
                event.preventDefault();
                form.requestSubmit();
            }
        };

        form.addEventListener("keydown", onKeyDown);
        return () => form.removeEventListener("keydown", onKeyDown);
        // deps comes from the caller: a non-literal list, not statically checkable
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
}
