type AlpineRuntime = {
    start: () => void;
};

export function startAlpine(runtime: AlpineRuntime): void {
    runtime.start();
}
