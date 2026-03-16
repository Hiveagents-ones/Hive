# -*- coding: utf-8 -*-
import os
import json
import sys
from datetime import datetime, timedelta
import requests

from tencentcloud.common import credential
from tencentcloud.common.profile.client_profile import ClientProfile
from tencentcloud.common.profile.http_profile import HttpProfile
from tencentcloud.common.exception.tencent_cloud_sdk_exception import TencentCloudSDKException
from tencentcloud.sms.v20210111 import sms_client, models


def send_feishu_message(webhook_url: str, content: dict):
    """发送飞书富文本卡片消息"""
    headers = {"Content-Type": "application/json; charset=utf-8"}
    data = {
        "msg_type": "interactive",
        "card": {
            "config": {"wide_screen_mode": True},
            "header": {
                "title": {"tag": "plain_text", "content": "📱 腾讯云短信余量提醒"},
                "template": "blue"
            },
            "elements": [
                {
                    "tag": "div",
                    "text": {
                        "tag": "lark_md",
                        "content": f"**剩余条数：{content['remaining']} 条**\n\n"
                                   f"总量：{content['total']} 条\n"
                                   f"已用：{content['used']} 条\n"
                                   f"有效期至：{content['expired']}"
                    }
                },
                {"tag": "hr"},
                {
                    "tag": "note",
                    "elements": [
                        {"tag": "plain_text", "content": f"查询时间：{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}"}
                    ]
                }
            ]
        }
    }
    try:
        resp = requests.post(webhook_url, headers=headers, json=data, timeout=10)
        if resp.status_code == 200:
            print("✅ 飞书消息发送成功")
        else:
            print(f"❌ 飞书发送失败: {resp.status_code} - {resp.text}", file=sys.stderr)
    except Exception as e:
        print(f"❌ 飞书请求异常: {e}", file=sys.stderr)


def main():
    # 从环境变量直接读取（适配 GitHub Actions）
    secret_id = os.getenv("TENCENTCLOUD_SECRET_ID")
    secret_key = os.getenv("TENCENTCLOUD_SECRET_KEY")
    sdk_app_id = os.getenv("TENCENT_SMS_SDK_APP_ID")
    feishu_webhook = os.getenv("FEISHU_SMS_WEBHOOK_URL")

    if not all([secret_id, secret_key, sdk_app_id]):
        print("❌ 缺少必要环境变量: TENCENTCLOUD_SECRET_ID, TENCENTCLOUD_SECRET_KEY, TENCENT_SMS_SDK_APP_ID", file=sys.stderr)
        sys.exit(1)

    try:
        cred = credential.Credential(secret_id, secret_key)
        httpProfile = HttpProfile()
        httpProfile.endpoint = "sms.tencentcloudapi.com"
        clientProfile = ClientProfile()
        clientProfile.httpProfile = httpProfile
        client = sms_client.SmsClient(cred, "ap-guangzhou", clientProfile)

        end_time = datetime.now()
        begin_time = end_time - timedelta(days=730)

        params = {
            "SmsSdkAppId": sdk_app_id,
            "Limit": 100,
            "Offset": 0,
            "BeginTime": begin_time.strftime("%Y%m%d%H"),
            "EndTime": end_time.strftime("%Y%m%d%H")
        }

        req = models.SmsPackagesStatisticsRequest()
        req.from_json_string(json.dumps(params))
        resp = client.SmsPackagesStatistics(req)

        # 输出原始响应（和你示例一致）
        result_str = resp.to_json_string()
        print("✅ 查询成功！")
        print(result_str)

        # 解析并发送飞书
        data = json.loads(result_str)
        packages = data.get("SmsPackagesStatisticsSet", [])
        if packages:
            pkg = packages[0]
            total = pkg["PackageAmount"]
            used = pkg["CurrentUsage"]
            remaining = total - used
            expired_str = datetime.fromtimestamp(pkg["PackageExpiredTime"]).strftime("%Y-%m-%d")

            if feishu_webhook:
                send_feishu_message(feishu_webhook, {
                    "total": total,
                    "used": used,
                    "remaining": remaining,
                    "expired": expired_str
                })

    except TencentCloudSDKException as e:
        print(f"❌ 腾讯云 API 错误: {e.code} - {e.message}", file=sys.stderr)
        sys.exit(1)
    except Exception as e:
        print(f"❌ 未知错误: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()

