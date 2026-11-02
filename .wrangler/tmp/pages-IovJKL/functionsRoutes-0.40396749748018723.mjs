import { onRequestGet as __api_admin_login_ts_onRequestGet } from "/home/user/housepros10/functions/api/admin/login.ts"
import { onRequestPost as __api_admin_login_ts_onRequestPost } from "/home/user/housepros10/functions/api/admin/login.ts"
import { onRequestGet as __api_admin_override_ts_onRequestGet } from "/home/user/housepros10/functions/api/admin/override.ts"
import { onRequestPost as __api_admin_override_ts_onRequestPost } from "/home/user/housepros10/functions/api/admin/override.ts"
import { onRequestGet as __api_admin_plan_ts_onRequestGet } from "/home/user/housepros10/functions/api/admin/plan.ts"
import { onRequestPost as __api_admin_plan_ts_onRequestPost } from "/home/user/housepros10/functions/api/admin/plan.ts"
import { onRequestPost as __api_admin_publish_ts_onRequestPost } from "/home/user/housepros10/functions/api/admin/publish.ts"
import { onRequestGet as __api_admin_runs_ts_onRequestGet } from "/home/user/housepros10/functions/api/admin/runs.ts"
import { onRequestPost as __api_admin_scrape_ts_onRequestPost } from "/home/user/housepros10/functions/api/admin/scrape.ts"
import { onRequestPost as __api_admin_scrape_all_ts_onRequestPost } from "/home/user/housepros10/functions/api/admin/scrape-all.ts"
import { onRequest as __api_admin_logout_ts_onRequest } from "/home/user/housepros10/functions/api/admin/logout.ts"
import { onRequest as __api_admin__middleware_ts_onRequest } from "/home/user/housepros10/functions/api/admin/_middleware.ts"
import { onRequest as __admin__middleware_ts_onRequest } from "/home/user/housepros10/functions/admin/_middleware.ts"

export const routes = [
    {
      routePath: "/api/admin/login",
      mountPath: "/api/admin",
      method: "GET",
      middlewares: [],
      modules: [__api_admin_login_ts_onRequestGet],
    },
  {
      routePath: "/api/admin/login",
      mountPath: "/api/admin",
      method: "POST",
      middlewares: [],
      modules: [__api_admin_login_ts_onRequestPost],
    },
  {
      routePath: "/api/admin/override",
      mountPath: "/api/admin",
      method: "GET",
      middlewares: [],
      modules: [__api_admin_override_ts_onRequestGet],
    },
  {
      routePath: "/api/admin/override",
      mountPath: "/api/admin",
      method: "POST",
      middlewares: [],
      modules: [__api_admin_override_ts_onRequestPost],
    },
  {
      routePath: "/api/admin/plan",
      mountPath: "/api/admin",
      method: "GET",
      middlewares: [],
      modules: [__api_admin_plan_ts_onRequestGet],
    },
  {
      routePath: "/api/admin/plan",
      mountPath: "/api/admin",
      method: "POST",
      middlewares: [],
      modules: [__api_admin_plan_ts_onRequestPost],
    },
  {
      routePath: "/api/admin/publish",
      mountPath: "/api/admin",
      method: "POST",
      middlewares: [],
      modules: [__api_admin_publish_ts_onRequestPost],
    },
  {
      routePath: "/api/admin/runs",
      mountPath: "/api/admin",
      method: "GET",
      middlewares: [],
      modules: [__api_admin_runs_ts_onRequestGet],
    },
  {
      routePath: "/api/admin/scrape",
      mountPath: "/api/admin",
      method: "POST",
      middlewares: [],
      modules: [__api_admin_scrape_ts_onRequestPost],
    },
  {
      routePath: "/api/admin/scrape-all",
      mountPath: "/api/admin",
      method: "POST",
      middlewares: [],
      modules: [__api_admin_scrape_all_ts_onRequestPost],
    },
  {
      routePath: "/api/admin/logout",
      mountPath: "/api/admin",
      method: "",
      middlewares: [],
      modules: [__api_admin_logout_ts_onRequest],
    },
  {
      routePath: "/api/admin",
      mountPath: "/api/admin",
      method: "",
      middlewares: [__api_admin__middleware_ts_onRequest],
      modules: [],
    },
  {
      routePath: "/admin",
      mountPath: "/admin",
      method: "",
      middlewares: [__admin__middleware_ts_onRequest],
      modules: [],
    },
  ]