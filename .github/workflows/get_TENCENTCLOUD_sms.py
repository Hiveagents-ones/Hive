# -*- coding: utf-8 -*-
import os
import json
from datetime import datetime, timedelta

# 加载 .env
from dotenv import load_dotenv
load_dotenv()

from tencentcloud.common import credential
from tencentcloud.common.profile.client_profile import ClientProfile
from tencentcloud.common.profile.http_profile import HttpProfile
from tencentcloud.common.exception.tencent_cloud_sdk_exception import TencentCloudSDKException
from tencentcloud.sms.v20210111 import sms_client, models

try:
    secret_id = os.getenv("TENCENTCLOUD_SECRET_ID")
    secret_key = os.getenv("TENCENTCLOUD_SECRET_KEY")
    sdk_app_id = os.getenv("TENCENT_SMS_SDK_APP_ID")

    if not all([secret_id, secret_key, sdk_app_id]):
        raise ValueError("请在 .env 中设置 TENCENTCLOUD_SECRET_ID、TENCENTCLOUD_SECRET_KEY 和 TENCENT_SMS_SDK_APP_ID")

    cred = credential.Credential(secret_id, secret_key)

    httpProfile = HttpProfile()
    httpProfile.endpoint = "sms.tencentcloudapi.com"

    clientProfile = ClientProfile()
    clientProfile.httpProfile = httpProfile

    client = sms_client.SmsClient(cred, "ap-guangzhou", clientProfile)

    # 构造带时间范围的请求 👇
    end_time = datetime.now()
    begin_time = end_time - timedelta(days=730)  # 最多查2年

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
    print("✅ 查询成功！")
    data = json.loads(resp.to_json_string())
    print(json.dumps(data, indent=2, ensure_ascii=False))

except TencentCloudSDKException as err:
    print("❌ 腾讯云 SDK 错误:")
    print(f"Code: {err.code}")
    print(f"Message: {err.message}")
    print(f"RequestId: {err.requestId}")
except Exception as e:
    print(f"❌ 错误: {e}")
