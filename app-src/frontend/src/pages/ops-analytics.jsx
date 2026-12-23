import React, { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { getJson, postJson } from "../app/api";
import { useAuth } from "../app/auth";
import { isSuperAdmin } from "./admin";

const PAGE_SIZE = 15;

export function OpsAnalyticsPage() {
  const { user } = useAuth();
  const [days, setDays] = useState(28);
  const [tab, setTab] = useState("visits");
  const [scope, setScope] = useState("human");
  const [report, setReport] = useState(null);
  const [visits, setVisits] = useState(null);
  const [engines, setEngines] = useState(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const allowed = isSuperAdmin(user);

  useEffect(() => {
    if (!allowed) return undefined;
    let cancelled = false;
    Promise.all([getJson(`/api/admin/visibility?days=${days}`), getJson(`/api/admin/site-analytics?days=${days}&scope=${scope}`)])
      .then(([visibility, site]) => {
        if (cancelled) return;
        setReport(visibility);
        setVisits(site);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "加载运营数据失败");
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, days, scope, reloadKey]);

  useEffect(() => {
    if (!allowed) return undefined;
    let cancelled = false;
    setEngines(null);
    getJson(`/api/admin/search-engines?days=${Math.min(days, 90)}`)
      .then((data) => {
        if (!cancelled) setEngines(data);
      })
      .catch((err) => {
        if (!cancelled) setEngines({ error: err.message || "加载搜索引擎数据失败", engines: [], recent_crawls: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, days, reloadKey]);

  if (!allowed) return <Navigate to="/redact" replace />;

  const surfaces = report?.surfaces || [];
  const citations = report?.citations || [];
  const umamiOn = Boolean(report?.configured);
  const tabs = [
    { id: "visits", label: "访问与转化" },
    { id: "search", label: "搜索引擎" },
    { id: "geo", label: "生成式 GEO" },
    ...(umamiOn ? [{ id: "overview", label: "流量总览（Umami）" }] : []),
    { id: "source", label: "数据源" },
  ];
  const visitedEngines = (engines?.engines || []).filter((item) => item.group === "search" && item.crawl).length;

  return (
    <div className="admin-workspace ops-workspace">
      <div className="admin-hero">
        <div>
          <div className="admin-kicker">仅超管可见</div>
          <h1>运营分析</h1>
          <p>官网和工作台的访问、转化，搜索引擎和生成式引擎的收录与引用。默认只统计真人访问。</p>
        </div>
        <div className="admin-stat-strip">
          <Stat value={visits?.site?.visitors ?? "—"} label={`官网真人访客 · 近 ${days} 天`} />
          <Stat value={funnelCount(visits, "arrived")} label="从官网进入工作台" />
          <Stat value={funnelCount(visits, "signed_in")} label="登录或注册" />
          <Stat value={engines ? visitedEngines : "…"} label="来过的搜索引擎爬虫" />
          <Stat value={pair(coverage(citations, "cn"), coverage(citations, "intl"), "%")} label="引用覆盖 国内/海外" />
        </div>
      </div>
      <div className="ops-toolbar">
        <div className="ops-tabs" role="tablist">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={tab === item.id ? "is-active" : ""}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="visibility-range">
          {[7, 28, 90].map((value) => (
            <button key={value} type="button" className={value === days ? "is-active" : ""} onClick={() => setDays(value)}>
              {`${value} 天`}
            </button>
          ))}
        </div>
      </div>
      {error && <div className="admin-banner error">{error}</div>}
      {!report && !error ? <p className="visibility-note">正在读取运营数据…</p> : null}
      {visits && tab === "visits" ? <VisitsPanel data={visits} scope={scope} onScope={setScope} /> : null}
      {tab === "search" ? <SearchPanel data={engines} /> : null}
      {tab === "geo" ? <GeoPanel engines={engines} citations={citations} surfaces={umamiOn ? surfaces : []} /> : null}
      {report && tab === "overview" && umamiOn ? (
        <section className="admin-card">
          {surfaces.map((surface) => (
            <SurfaceBlock key={surface.id} surface={surface} />
          ))}
        </section>
      ) : null}
      {report && tab === "source" ? (
        <SourcePanel status={report.source_status} howToRead={report.how_to_read} onSaved={() => setReloadKey((key) => key + 1)} />
      ) : null}
    </div>
  );
}

function funnelCount(visits, id) {
  const step = visits?.funnel?.find((item) => item.id === id);
  return step ? step.count : "—";
}

function usePager(rows, size = PAGE_SIZE) {
  const [page, setPage] = useState(0);
  const pages = Math.max(Math.ceil(rows.length / size), 1);
  useEffect(() => {
    if (page >= pages) setPage(0);
  }, [page, pages]);
  return { page, pages, setPage, rows: rows.slice(page * size, page * size + size) };
}

function Pager({ pager, total }) {
  if (pager.pages <= 1) return null;
  return (
    <div className="ops-pager">
      <span>
        {`共 ${total} 条 · 第 ${pager.page + 1}/${pager.pages} 页`}
      </span>
      <button type="button" disabled={pager.page === 0} onClick={() => pager.setPage(pager.page - 1)}>
        上一页
      </button>
      <button type="button" disabled={pager.page >= pager.pages - 1} onClick={() => pager.setPage(pager.page + 1)}>
        下一页
      </button>
    </div>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <label className="ops-select">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function TopList({ title, rows, nameKey = "name", extraKey, countKey = "visitors", initial = 5 }) {
  const [open, setOpen] = useState(false);
  if (!rows?.length) return null;
  const shown = open ? rows : rows.slice(0, initial);
  return (
    <div className="visibility-table-wrap">
      <h4>{title}</h4>
      <table className="admin-metric-table">
        <tbody>
          {shown.map((row, index) => (
            <tr key={`${title}-${row[nameKey]}-${index}`}>
              <td>
                {row[nameKey]}
                {extraKey && row[extraKey] ? <small>{row[extraKey]}</small> : null}
              </td>
              <td>{row[countKey]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > initial ? (
        <button type="button" className="ops-more" onClick={() => setOpen(!open)}>
          {open ? "收起" : `展开全部 ${rows.length} 项`}
        </button>
      ) : null}
    </div>
  );
}

const VISITOR_KINDS = [
  ["human", "真人"],
  ["engaged", "真人 · 有真实交互"],
  ["all", "全部类型"],
  ["bot", "疑似机器"],
  ["admin", "管理员本人"],
  ["unknown", "早期记录（无明细）"],
];
const VISITOR_SITES = [
  ["any", "不限"],
  ["site", "看过官网"],
  ["app", "进过工作台"],
  ["used", "上传过文件"],
  ["account", "登录或注册过"],
];

function VisitsPanel({ data, scope, onScope }) {
  const [kind, setKind] = useState("human");
  const [where, setWhere] = useState("any");
  const [showAllDays, setShowAllDays] = useState(false);
  const top = data.funnel[0]?.count || 0;
  const daysWithData = data.site.series.filter((row) => row.views || row.arrived).reverse();
  const dayRows = showAllDays ? daysWithData : daysWithData.slice(0, 7);
  const kinds = data.kinds || {};
  const visitors = useMemo(
    () =>
      (data.visitors || []).filter(
        (row) =>
          (kind === "all" || row.kind === kind || (kind === "engaged" && row.kind === "human" && row.engaged)) &&
          (where === "any" ||
            (where === "site" && row.site_views) ||
            (where === "app" && row.app_views) ||
            (where === "used" && row.used) ||
            (where === "account" && row.account))
      ),
    [data.visitors, kind, where]
  );
  const pager = usePager(visitors);

  return (
    <>
      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>从看官网到真正用起来</h2>
            <small>
              {data.since ? `从 ${data.since} 开始统计。` : "还没有任何访问记录。"}
              {"同一个人同一天只算一次。"}
              {`这段时间：真人 ${kinds.human || 0}${data.engaged_since ? `（其中 ${data.engaged_humans || 0} 人有滚动、点击等真实交互）` : ""} · 疑似机器 ${kinds.bot || 0} · 管理员本人 ${kinds.admin || 0}${kinds.unknown ? ` · 早期记录 ${kinds.unknown}` : ""}。`}
            </small>
          </div>
          <Select
            label="统计口径"
            value={scope}
            onChange={onScope}
            options={[
              ["human", "只算真人"],
              ["all", "全部（含机器和管理员）"],
            ]}
          />
        </div>
        <div className="ops-funnel">
          {data.funnel.map((step, index) => {
            const previous = index ? data.funnel[index - 1].count : 0;
            const width = top ? Math.max((step.count / top) * 100, step.count ? 4 : 0) : 0;
            return (
              <div key={step.id} className="ops-funnel-row">
                <span className="ops-funnel-label">{step.label}</span>
                <span className="ops-funnel-bar">
                  <i style={{ width: `${width}%` }} />
                </span>
                <strong>{step.count}</strong>
                <small>{index && previous ? `${Math.round((step.count / previous) * 100)}%` : ""}</small>
              </div>
            );
          })}
        </div>
        <p className="visibility-note">
          {`官网浏览 ${data.site.views} 次，点「联系」${data.site.contacted} 人。工作台这段时间免注册试用 ${data.app.guests ?? 0} 人，新注册 ${data.app.signups} 人，有账号并上传或脱敏过文件的共 ${data.app.active_users} 人（含不是从官网来的）。`}
          {"免注册试用的游客账号一天后自动删除，不算注册。"}
        </p>
      </section>
      <section className="admin-card">
        <div className="visibility-columns">
          <div className="visibility-region">
            <h4>每天</h4>
            {dayRows.length ? (
              <table className="admin-metric-table ops-matrix">
                <thead>
                  <tr>
                    <th>日期</th>
                    <th>浏览</th>
                    <th>访客</th>
                    <th>点立即体验</th>
                    <th>进工作台</th>
                  </tr>
                </thead>
                <tbody>
                  {dayRows.map((row) => (
                    <tr key={row.day}>
                      <td>{row.day}</td>
                      <td>{row.views}</td>
                      <td>{row.visitors}</td>
                      <td>{row.tried}</td>
                      <td>{row.arrived}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="visibility-note">这段时间没有访问。</p>
            )}
            {daysWithData.length > 7 ? (
              <button type="button" className="ops-more" onClick={() => setShowAllDays(!showAllDays)}>
                {showAllDays ? "只看最近 7 天" : `展开全部 ${daysWithData.length} 天`}
              </button>
            ) : null}
          </div>
          <div className="visibility-region">
            <TopList title="访客从哪来" rows={data.site.referrers} extraKey="channel" />
            <TopList title="落地页（/en/ 是英文页）" rows={data.site.landings || []} />
            <TopList title="地区" rows={data.site.countries} />
            <TopList title="设备" rows={data.site.devices || []} />
          </div>
        </div>
      </section>
      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>访客明细</h2>
            <small>
              {`同一个人同一天合并成一行。IP 和浏览器原始信息保留 ${data.detail_days} 天。`}
              「疑似机器」看的是 IP 属于谁：机房和云服务器、商业 VPN、IP 出租商，依据写在类型下面；这类网络上的访客如果登录了或有真实交互，仍算真人。
              {data.engaged_since ? `「有交互」从 ${data.engaged_since} 开始记录。` : ""}
            </small>
          </div>
          <div className="ops-filters">
            <Select label="类型" value={kind} onChange={setKind} options={VISITOR_KINDS} />
            <Select label="看过" value={where} onChange={setWhere} options={VISITOR_SITES} />
          </div>
        </div>
        {visitors.length ? (
          <>
            <div className="ops-visitors-wrap">
              <table className="admin-metric-table ops-matrix ops-visitors">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>类型</th>
                    <th>地点 · 运营商</th>
                    <th>IP</th>
                    <th>设备 · 系统 · 浏览器</th>
                    <th>来源</th>
                    <th>看了</th>
                    <th>账号</th>
                    <th>之后</th>
                  </tr>
                </thead>
                <tbody>
                  {pager.rows.map((row, index) => (
                    <tr key={`${row.first}-${row.ip}-${index}`} className={row.kind !== "human" ? "is-muted-visit" : ""}>
                      <td>
                        {row.first}
                        {row.last && !row.first.endsWith(row.last) ? <small>至 {row.last}</small> : null}
                      </td>
                      <td className="ops-kind-cell">
                        <span className={`ops-kind ops-kind-${row.kind}`}>{row.kind_label}</span>
                        {row.engaged && row.kind === "human" ? <span className="ops-kind ops-kind-engaged">有交互</span> : null}
                        {(row.reasons || []).map((reason) => (
                          <small key={reason}>{reason}</small>
                        ))}
                        {row.note ? <small>{row.note}</small> : null}
                      </td>
                      <td>
                        {row.place}
                        {row.isp ? <small>{row.isp}</small> : null}
                        {row.network ? (
                          <small className="ops-network" title={row.network}>
                            {row.network}
                          </small>
                        ) : null}
                      </td>
                      <td className="ops-ip">{row.ip || "—"}</td>
                      <td title={row.user_agent || ""}>
                        {[row.device, row.device_model].filter(Boolean).join(" ") || "—"}
                        <small>{[row.os, row.browser].filter(Boolean).join(" · ")}</small>
                      </td>
                      <td>{row.referrer || "直接访问"}</td>
                      <td>
                        {row.site_views ? `官网 ${row.site_views} 页` : ""}
                        {row.app_views ? <small>{`工作台 ${row.app_views} 页`}</small> : null}
                      </td>
                      <td>{row.account || (row.guest ? "游客（免注册）" : "—")}</td>
                      <td>
                        {row.used && row.account
                          ? "上传过文件，有账号"
                          : row.used
                            ? "免注册上传过文件"
                            : row.account
                              ? "登录了"
                              : row.arrived
                                ? "进了工作台"
                                : row.tried
                                  ? "点了立即体验"
                                  : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager pager={pager} total={visitors.length} />
          </>
        ) : (
          <p className="visibility-note">没有符合条件的访客。可以把「类型」改成「全部类型」看看。</p>
        )}
      </section>
    </>
  );
}

function EngineCard({ engine }) {
  const api = engine.api || {};
  const crawl = engine.crawl;
  return (
    <div className="visibility-region ops-engine">
      <h4>
        {engine.label}
        <small>{engine.region}</small>
      </h4>
      <div className="ops-engine-line">
        <span>爬虫来访</span>
        {crawl ? (
          <strong>
            {`最近 ${crawl.last} · 共 ${crawl.hits} 次 · ${crawl.page_count} 个页面`}
          </strong>
        ) : (
          <em>还没来过</em>
        )}
      </div>
      {crawl?.checkable ? (
        <p className="visibility-note">
          {`其中 ${crawl.verified} 次已用反向域名核实是官方爬虫${crawl.verified < crawl.hits ? "，其余还在核实或解析失败" : ""}。`}
        </p>
      ) : null}
      {engine.fake ? <p className="visibility-note ops-error">{`另有 ${engine.fake} 次冒充它的请求，已剔除，不计入上面的次数。`}</p> : null}
      {api.unsupported ? (
        <p className="visibility-note">没有开放数据接口，展现、点击和收录量要到后台看。</p>
      ) : null}
      {api.configured === false && !api.unsupported ? (
        <p className="visibility-note">接上接口后，这里会显示展现、点击和热门搜索词。到「数据源」填写。</p>
      ) : null}
      {api.error ? <p className="visibility-note ops-error">接口报错：{api.error}</p> : null}
      {api.configured && !api.error ? (
        <>
          <div className="visibility-stats">
            <div>
              <strong>{api.impressions ?? 0}</strong>
              <span>展现</span>
            </div>
            <div>
              <strong>{api.clicks ?? 0}</strong>
              <span>点击</span>
            </div>
            <div>
              <strong>{api.indexed ?? "—"}</strong>
              <span>已收录</span>
            </div>
          </div>
          <TopList title="热门搜索词" rows={api.queries || []} nameKey="query" countKey="impressions" />
        </>
      ) : null}
      {engine.dashboard ? (
        <a className="ops-dashboard-link" href={engine.dashboard} target="_blank" rel="noreferrer">
          打开后台 ↗
        </a>
      ) : null}
    </div>
  );
}

const CRAWL_CHECKS = {
  verified: "已核实",
  fake: "冒充",
  pending: "核实中",
  unchecked: "无法核实",
};

function CrawlTable({ rows, group, engines }) {
  const [engine, setEngine] = useState("all");
  const [check, setCheck] = useState("all");
  const allowed = new Set((engines || []).filter((item) => item.group === group).map((item) => item.id));
  const filtered = rows.filter(
    (row) =>
      allowed.has(row.engine) &&
      (engine === "all" || row.engine === engine) &&
      (check === "all" || (check === "real" ? row.verified !== "fake" : row.verified === check))
  );
  const options = [["all", "全部"], ...(engines || []).filter((item) => item.group === group && item.crawl).map((item) => [item.id, item.label])];
  const pager = usePager(filtered);
  return (
    <>
      <div className="ops-filters ops-filters-inline">
        <Select label="爬虫" value={engine} onChange={setEngine} options={options} />
        <Select
          label="真假"
          value={check}
          onChange={setCheck}
          options={[
            ["all", "全部"],
            ["real", "去掉冒充的"],
            ["verified", "已核实"],
            ["fake", "冒充"],
          ]}
        />
      </div>
      {filtered.length ? (
        <>
          <div className="ops-visitors-wrap">
            <table className="admin-metric-table ops-matrix ops-visitors">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>爬虫</th>
                  <th>页面</th>
                  <th>状态</th>
                  <th>真假</th>
                  <th>IP · 归属</th>
                </tr>
              </thead>
              <tbody>
                {pager.rows.map((row, index) => (
                  <tr key={`${row.time}-${index}`} className={row.verified === "fake" ? "is-muted-visit" : ""}>
                    <td>{row.time}</td>
                    <td title={row.user_agent}>{row.label}</td>
                    <td>{row.path}</td>
                    <td>{row.status ?? "—"}</td>
                    <td>
                      <span className={`ops-kind ops-check-${row.verified || "unchecked"}`}>
                        {CRAWL_CHECKS[row.verified] || CRAWL_CHECKS.unchecked}
                      </span>
                    </td>
                    <td>
                      <span className="ops-ip">{row.ip}</span>
                      {row.place ? <small>{row.place}</small> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager pager={pager} total={filtered.length} />
        </>
      ) : (
        <p className="visibility-note">这段时间还没有记录。</p>
      )}
    </>
  );
}

function SearchPanel({ data }) {
  if (!data) return <p className="visibility-note">正在读取搜索引擎数据…（接了必应或 Google 接口时会慢几秒）</p>;
  const featured = (data.engines || []).filter((item) => ["baidu", "toutiao", "google", "bing"].includes(item.id));
  const others = (data.engines || []).filter((item) => item.group === "search" && !featured.includes(item));
  return (
    <>
      {data.error ? <div className="admin-banner error">{data.error}</div> : null}
      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>四大搜索引擎</h2>
            <small>
              爬虫来访来自官网服务器的记录，能最早看出谁已经来抓过。必应和 Google 接上官方接口后显示展现和点击；百度、头条没有开放接口。
              {data.crawler_log ? "" : " 爬虫记录刚开启，之后的来访才会出现在这里。"}
            </small>
          </div>
        </div>
        <div className="ops-engine-grid">
          {featured.map((engine) => (
            <EngineCard key={engine.id} engine={engine} />
          ))}
        </div>
        {others.length ? (
          <TopList
            title="其他搜索引擎爬虫"
            rows={others.map((item) => ({ name: item.label, visitors: `${item.crawl.hits} 次 · 最近 ${item.crawl.last}` }))}
          />
        ) : null}
      </section>
      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>搜索引擎爬虫来访记录</h2>
            <small>
              最近 300 次。百度、Google、必应、Yandex、Apple、搜狗、花瓣会用反向域名核实：IP 反查出的域名必须属于这家引擎，再正查回同一个 IP，才算真的。
              头条和 AI 爬虫没有公开核实办法，标「无法核实」。
            </small>
          </div>
        </div>
        <CrawlTable rows={data.recent_crawls || []} group="search" engines={data.engines} />
      </section>
    </>
  );
}

function GeoPanel({ engines, citations, surfaces }) {
  const aiEngines = (engines?.engines || []).filter((item) => item.group === "ai");
  return (
    <>
      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>AI 爬虫来访</h2>
            <small>GPTBot、ClaudeBot、Perplexity 等来抓过页面，说明内容有机会被这些 AI 读到或引用。</small>
          </div>
        </div>
        {!engines ? <p className="visibility-note">正在读取…</p> : null}
        {engines && !aiEngines.length ? <p className="visibility-note">这段时间还没有 AI 爬虫来访记录。</p> : null}
        {aiEngines.length ? (
          <TopList title="按来源" rows={aiEngines.map((item) => ({ name: item.label, visitors: `${item.crawl.hits} 次 · 最近 ${item.crawl.last}` }))} />
        ) : null}
        {engines ? <CrawlTable rows={engines.recent_crawls || []} group="ai" engines={engines.engines} /> : null}
      </section>
      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>回答里有没有引用我们</h2>
            <small>用固定问题去问引擎，看回答引用了哪些网址。和点击无关。</small>
          </div>
        </div>
        <div className="visibility-columns">
          {citations.map((region) => (
            <CitationRegion key={region.id} region={region} />
          ))}
        </div>
      </section>
      {surfaces.length ? (
        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <h2>生成式引擎带来的点击（Umami）</h2>
            </div>
          </div>
          {surfaces.map((surface) => (
            <div key={surface.id} className="visibility-surface">
              <h3>{surface.label}</h3>
              {surface.regions?.length ? (
                <ChannelMatrix
                  surface={surface}
                  channels={[
                    ["ai_cn", "国内生成式引擎"],
                    ["ai_intl", "海外生成式引擎"],
                  ]}
                />
              ) : null}
            </div>
          ))}
        </section>
      ) : null}
    </>
  );
}

function Stat({ value, label }) {
  return (
    <div>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function pair(left, right, unit = "") {
  const show = (value) => (value == null ? "—" : `${value}${unit}`);
  return `${show(left)} / ${show(right)}`;
}

function coverage(citations, regionId) {
  const region = citations.find((item) => item.id === regionId);
  if (!region?.available) return null;
  const asked = new Set();
  const cited = new Set();
  region.engines.forEach((engine) =>
    engine.results.forEach((row) => {
      asked.add(row.query);
      if (row.cited) cited.add(row.query);
    })
  );
  return asked.size ? Math.round((cited.size * 100) / asked.size) : null;
}

function SurfaceBlock({ surface }) {
  return (
    <div className="visibility-surface">
      <h3>
        {surface.label}
        {surface.visitors != null ? (
          <small>
            {`共 ${surface.visitors} 访客 · ${surface.pageviews} 浏览`}
            {surface.unlocated_visitors ? ` · 未识别地区 ${surface.unlocated_visitors}` : ""}
          </small>
        ) : null}
      </h3>
      {surface.error ? <p className="visibility-note">{surface.error}</p> : null}
      {surface.regions?.length ? (
        <div className="visibility-columns">
          {surface.regions.map((region) => (
            <RegionColumn key={region.id} region={region} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function RegionColumn({ region }) {
  return (
    <div className="visibility-region">
      <h4>{region.label}</h4>
      <div className="visibility-stats">
        <div><strong>{region.pageviews}</strong><span>浏览量</span></div>
        <div><strong>{region.visitors}</strong><span>访客</span></div>
        <div><strong>{region.visits}</strong><span>访问次数</span></div>
      </div>
      <MetricTable title="来源渠道" rows={region.channels} nameKey="label" />
      <MetricTable title="引荐来源" rows={region.referrers.slice(0, 12)} nameKey="name" extraKey="channel" />
      <MetricTable title="落地页" rows={region.landing_pages} nameKey="path" />
      <MetricTable title="活动参数" rows={region.utm_sources.slice(0, 12)} nameKey="name" extraKey="channel" />
      <MetricTable title="转化事件" rows={region.events} nameKey="name" countKey="count" />
    </div>
  );
}

function MetricTable({ title, rows, nameKey, extraKey, countKey = "visitors" }) {
  if (!rows?.length) return null;
  return (
    <div className="visibility-table-wrap">
      <h4>{title}</h4>
      <table className="admin-metric-table">
        <tbody>
          {rows.map((row) => (
            <tr key={`${title}-${row[nameKey]}-${row[extraKey] || ""}`}>
              <td>
                {row[nameKey]}
                {extraKey && row[extraKey] ? <small>{row[extraKey]}</small> : null}
              </td>
              <td>{row[countKey]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChannelMatrix({ surface, channels }) {
  const regionValue = (regionId, channelId) =>
    surface.regions.find((region) => region.id === regionId)?.channels.find((row) => row.id === channelId)?.visitors || 0;
  return (
    <table className="admin-metric-table ops-matrix">
      <thead>
        <tr>
          <th>渠道</th>
          <th>国内访客</th>
          <th>海外访客</th>
          <th>合计</th>
        </tr>
      </thead>
      <tbody>
        {channels.map(([id, label]) => {
          const cn = regionValue("cn", id);
          const intl = regionValue("intl", id);
          return (
            <tr key={id}>
              <td>{label}</td>
              <td>{cn}</td>
              <td>{intl}</td>
              <td>{cn + intl}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function CitationRegion({ region }) {
  return (
    <div className="visibility-region">
      <h4>{region.label}</h4>
      <p className="visibility-note">{region.method}</p>
      {!region.available ? (
        <p className="visibility-note">
          还没有检查结果。在服务器上运行 <code>python3 analytics/geo/check.py {region.id} 你的域名</code>，
          结果写进 analytics/geo/checks/{region.id}，刷新本页即可看到。
        </p>
      ) : (
        region.engines.map((engine) => (
          <div key={engine.engine} className="visibility-table-wrap">
            <h4>
              {engine.engine}
              <small>
                {`${engine.coverage_pct ?? "—"}% · ${engine.cited}/${engine.total} 个问题被引用 · ${engine.file}`}
              </small>
            </h4>
            <ul className="visibility-queries">
              {engine.results.map((item) => (
                <li key={item.query}>
                  {item.error ? "出错" : item.cited ? "已引用" : item.retrieved ? "检索到未引用" : "未引用"} · {item.query}
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </div>
  );
}

const ENGINE_FIELDS = [
  {
    key: "bing_api_key",
    label: "必应 Webmaster API 密钥",
    secret: true,
    hint: "Bing Webmaster 后台右上角「设置 → API 访问 → API 密钥」生成",
  },
  { key: "bing_site_url", label: "必应里登记的网站地址", placeholder: "https://global.qingjiaolab.com/" },
  {
    key: "google_service_account",
    label: "Google 服务账号密钥（JSON）",
    secret: true,
    multiline: true,
    hint: "粘贴服务账号 JSON 文件的全部内容；并在 Search Console「设置 → 用户和权限」把这个服务账号加为用户",
  },
  { key: "gsc_property", label: "Search Console 资源", placeholder: "sc-domain:qingjiaolab.com" },
];

const SOURCE_FIELDS = [
  { key: "umami_url", label: "Umami 地址", placeholder: "http://10.90.3.170:3000", hint: "后端从这里读取浏览和来源数据" },
  { key: "umami_script_url", label: "统计脚本地址（可不填）", placeholder: "默认是 Umami 地址 + /script.js", hint: "浏览器加载的地址。后端和浏览器访问 Umami 的地址不同时才需要填" },
  { key: "umami_username", label: "Umami 用户名", placeholder: "admin" },
  { key: "umami_password", label: "Umami 密码", secret: true },
  { key: "umami_api_token", label: "或 API Token", secret: true, hint: "Umami Cloud 用 API Key；自建可以只填用户名密码" },
  { key: "site_website_id", label: "海外官网 website id" },
  { key: "site_cn_website_id", label: "国内官网 website id（可不填）" },
  { key: "app_website_id", label: "工作台 website id", hint: "填了以后，工作台页面会自动加载统计脚本" },
];

function SourcePanel({ status, howToRead, onSaved }) {
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const locked = new Set(status?.env_locked || []);

  useEffect(() => {
    const next = {};
    [...ENGINE_FIELDS, ...SOURCE_FIELDS].forEach((field) => {
      next[field.key] = field.secret ? "" : status?.[field.key] || "";
    });
    setForm(next);
  }, [status]);

  async function save() {
    setBusy(true);
    setMessage("");
    const payload = {};
    [...ENGINE_FIELDS, ...SOURCE_FIELDS].forEach((field) => {
      if (locked.has(field.key)) return;
      if (field.secret && !form[field.key]) return;
      payload[field.key] = form[field.key] || "";
    });
    try {
      await postJson("/api/admin/visibility/source", payload);
      setMessage("已保存");
      onSaved();
    } catch (err) {
      setMessage(err.message || "保存失败");
    } finally {
      setBusy(false);
    }
  }

  const renderField = (field) => (
    <label key={field.key} className={field.multiline ? "ops-form-wide" : ""}>
      {field.label}
      {field.multiline ? (
        <textarea
          rows={4}
          value={form[field.key] || ""}
          disabled={locked.has(field.key)}
          onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
          placeholder={status?.[`${field.key}_set`] ? "已配置，留空则不改" : '{"type": "service_account", "client_email": "...", "private_key": "..."}'}
        />
      ) : (
        <input
          type={field.secret ? "password" : "text"}
          value={form[field.key] || ""}
          disabled={locked.has(field.key)}
          onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
          placeholder={
            locked.has(field.key)
              ? "由服务器环境变量设置"
              : field.secret && status?.[`${field.key}_set`]
                ? "已配置，留空则不改"
                : field.placeholder || ""
          }
        />
      )}
      {field.hint ? <small className="field-hint">{field.hint}</small> : null}
    </label>
  );

  return (
    <>
      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>搜索引擎数据接口</h2>
            <small>接上后，「搜索引擎」页会显示必应和 Google 的展现、点击和热门搜索词。百度、头条没有开放数据接口。</small>
          </div>
        </div>
        <p className="admin-status">
          必应：{status?.bing_api_key_set ? "已配置" : "未配置"} · Google：
          {status?.google_service_account_set ? `已配置（${status.google_service_account_email}）` : "未配置"}
        </p>
        <div className="ops-form">{ENGINE_FIELDS.map(renderField)}</div>
        <details className="visibility-reading ops-umami">
          <summary>可选：Umami 统计（{status?.connected ? `已配置 · ${status.umami_url}` : "未配置"}）</summary>
          <p className="visibility-note">
            「访问与转化」由工作台自己统计，不需要 Umami。只有想要 Umami 的完整报表时才需要填。
          </p>
          <div className="ops-form">{SOURCE_FIELDS.map(renderField)}</div>
        </details>
        <div className="admin-card-actions">
          {message ? <span className="visibility-note">{message}</span> : null}
          <button type="button" className="primary-action" disabled={busy} onClick={save}>
            {busy ? "保存中…" : "保存"}
          </button>
        </div>
      </section>
      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>这些数怎么读</h2>
            <small>
              AI 来源名单用 <a href="https://github.com/MalteBerlin/LLM-Referrer" target="_blank" rel="noreferrer">LLM-Referrer</a>；
              海外引用检查用 <a href="https://github.com/shadowresearch/auto-geo" target="_blank" rel="noreferrer">auto-geo</a>。
            </small>
          </div>
        </div>
        {(howToRead || []).map((line) => (
          <p key={line} className="visibility-note">{line}</p>
        ))}
      </section>
    </>
  );
}
