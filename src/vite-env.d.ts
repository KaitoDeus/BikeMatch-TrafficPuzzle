/// <reference types="vite/client" />

declare module '*.mp3' {
  const src: string;
  export default src;
}

declare module '*.aac' {
  const src: string;
  export default src;
}

declare const __APP_VERSION__: string;
declare const __GIT_SHA__: string;
