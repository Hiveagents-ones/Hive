/**
 * Redis 验证码写入辅助工具
 *
 * 通过 SSH 到生产服务器，使用 Django cache.set() 写入验证码。
 * 必须使用 Django cache API 而非直接 redis 操作，因为 Django cache
 * 会 pickle 序列化值，直接用 redis.setex 写入的原始字符串无法被
 * cache.get 正确反序列化。
 */
import { execSync } from "child_process";

const SSH_KEY = "~/.ssh/hivecore-key.pem";
const SSH_HOST = "ec2-user@<REDACTED_SERVER_IP>";

/**
 * 通过 SSH 在生产服务器使用 Django cache.set() 设置手机验证码
 */
export function setPhoneVerificationCode(
  phone: string,
  code: string,
  ttl = 300
): void {
  const pyCode = `from django.core.cache import cache; cache.set('sms_verification_code:${phone}', '${code}', ${ttl}); v = cache.get('sms_verification_code:${phone}'); print(f'OK:{v}')`;

  const cmd = `ssh -i ${SSH_KEY} -o StrictHostKeyChecking=no ${SSH_HOST} "cd /opt/hivecore && source venv-uv/bin/activate && python manage.py shell -c \\"${pyCode}\\""`;

  const result = execSync(cmd, { encoding: "utf-8", timeout: 20_000 });

  if (!result.includes(`OK:${code}`)) {
    throw new Error(`Redis SET failed: ${result.trim()}`);
  }
  console.log(`[redis-auth] Set verification code for ${phone}: ${code}`);
}

/**
 * 通过 SSH 在生产服务器使用 Django cache.set() 设置邮箱验证码
 */
export function setEmailVerificationCode(
  email: string,
  code: string,
  ttl = 300
): void {
  const lowerEmail = email.toLowerCase();
  const pyCode = `from django.core.cache import cache; cache.set('email_verification_code:${lowerEmail}', '${code}', ${ttl}); v = cache.get('email_verification_code:${lowerEmail}'); print(f'OK:{v}')`;

  const cmd = `ssh -i ${SSH_KEY} -o StrictHostKeyChecking=no ${SSH_HOST} "cd /opt/hivecore && source venv-uv/bin/activate && python manage.py shell -c \\"${pyCode}\\""`;

  const result = execSync(cmd, { encoding: "utf-8", timeout: 20_000 });

  if (!result.includes(`OK:${code}`)) {
    throw new Error(`Redis SET failed: ${result.trim()}`);
  }
  console.log(
    `[redis-auth] Set verification code for ${lowerEmail}: ${code}`
  );
}
