import axios from "axios";
import { FunctionItem, UseConfig } from "./types";

export function useResolveFunctionUrl(config: UseConfig) {

    function fallbackResolveFunctionUri(item: FunctionItem): string {
        const path = item.menuPath || `apps/${item.appDomain}/${item.appModule}/${item.appGroup}/${item.code}/index.html`;
        return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`;
    }

    /**
     * 调用服务将获取指定标识功能菜单的页面地址
     * @param functionId 功能菜单标识
     * @returns 功能菜单页面Url地址
     */
    function resolve(functionItem: FunctionItem) {
        const { resolveFunctionUri } = config.options;
        // 场景和领域菜单可省略 menuPath，目录由四级菜单编码组成。
        const bundled = functionItem.menuPath?.startsWith('apps/platform/') ||
            functionItem.menuPath?.startsWith('apps/meta-modeling/') ||
            (functionItem.appDomain === 'platform' && functionItem.appGroup === 'customize');
        if (bundled || !resolveFunctionUri) {
            return Promise.resolve(fallbackResolveFunctionUri(functionItem));
        }
        const url = `${resolveFunctionUri}/${functionItem.id}`;
        return new Promise<string>((resolve) => {
            axios.get(url).then((response) => {
                const functionUrl = response.data.invokingConfig.url;
                resolve(functionUrl);
            }, () => {
                const fallbackFunctionUrl = fallbackResolveFunctionUri(functionItem);
                resolve(fallbackFunctionUrl);
            });
        });
    }

    return { resolve };
}
