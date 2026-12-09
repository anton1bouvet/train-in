import { useEffect, type DependencyList, type RefObject } from "react";

// Enter submits from any field, bypassing whatever blocks the browser's
// implicit submission (autofilled fields, date pickers, focus quirks).
// Attached imperatively (not as a JSX prop) so the listener does not sit
// on a non-interactive element.
//
// deps : liste de dépendances du useEffect. À préciser quand le <form> référencé
// est recréé (ex. changement d'étape dans Register) pour ré-accrocher l'écouteur
// au nouveau nœud ; défaut [] pour un formulaire stable comme Login.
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
        // deps vient de l'appelant : liste non littérale, non vérifiable statiquement
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
}
