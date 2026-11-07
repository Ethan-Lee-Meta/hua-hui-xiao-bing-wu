/** Current release: local configuration only; no paid cloud dependency. */
export const AD_SOURCE:'local'|'cloud'='local';
export const AD_LOCAL={
    schemaVersion:1,
    appId:'wx3fcf70bd1adb9791',
    enabled:false,
    rewardedVideoAdUnitId:'',
    placements:{outfit:true,scene:true},
};
/** Optional future cloud configuration. envId is public, never an API key. */
export const AD_CLOUD = {
    appId:'wx3fcf70bd1adb9791',
    envId:'',
    collection:'ice_ad_config',
    document:'main',
} as const;
