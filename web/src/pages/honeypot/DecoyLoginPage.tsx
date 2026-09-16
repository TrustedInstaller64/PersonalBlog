import { submitDecoyCredentials } from "../../data/honeypotApi.ts";
import { LoginPage } from "../admin/LoginPage.tsx";

/**
 * 挂在 /admin 下的诱饵。
 *
 * 直接复用真后台的登录组件而不是另写一个：两者长得不一样就失去意义了。
 * 唯一的差别是提交函数——它指向的接口永远返回"用户名或密码不正确"。
 *
 * 真后台在 /Servicemanager，与这里无关；这个路径的存在只是为了让
 * 扫描器和翻目录的人有个看起来值得一试的目标，并且留下记录。
 */
export function DecoyLoginPage() {
  return <LoginPage onSignIn={submitDecoyCredentials} />;
}
