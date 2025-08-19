import request from "../config";
import type { AccessStatus } from "../interface/access";

/**
 * 获取今日用量
 */
function accessGetStatus(address: string) {
    return request<AccessStatus>({
        url: "/access/status",
        method: "get",
        params: { address },
    });
}

export default {
    accessGetStatus,
};
