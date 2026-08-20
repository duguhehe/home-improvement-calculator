declare module 'alpinejs' {
    type AlpineRuntime = {
        start: () => void;
    };

    const Alpine: AlpineRuntime;

    export default Alpine;
}
