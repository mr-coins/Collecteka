// The two Pages builds share an origin. Scope all local stores and sessions.
export const dev=import.meta.env?.BASE_URL==='/Collecteka/dev/'
export const channelKey=key=>dev?'dev:'+key:key
export const build=typeof __BUILD_INFO__==='undefined'?{}:__BUILD_INFO__
