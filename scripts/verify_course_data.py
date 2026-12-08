#!/usr/bin/env python3
"""Verify course data snapshots, sources, and footer dates against course-catalog.json."""

import argparse
from datetime import date
from html import unescape
import json
from pathlib import Path
import re
from urllib.parse import urlsplit


ALLOWED_SOURCE_HOSTS = {
    "eastmoney-macro": {"datacenter-web.eastmoney.com"},
    "BLS": {"www.bls.gov", "bls.gov"},
}

SNAPSHOT_SPECS = {
    "0-2": {
        "file": "data/macro/cn/cpi/2025-01_2026-10.json",
        "metrics": [
            {
                "key": "2026-10.cpi_yoy",
                "definition": "cpi_yoy",
                "value": 0.7,
                "unit": "%",
                "period": "2026-10",
                "as_of": "2026-10-01",
                "source": "eastmoney-macro",
                "kind": "reported",
            }
        ],
    },
    "1-1": {
        "file": "data/macro/cn/m2/2025-01_2026-10.json",
        "metrics": [
            {
                "key": "2026-10.m2_yoy",
                "definition": "m2_yoy",
                "value": 7.1,
                "unit": "%",
                "period": "2026-10",
                "as_of": "2026-10-01",
                "source": "eastmoney-macro",
                "kind": "reported",
            }
        ],
    },
    "4-5": {
        "file": "data/macro/us/nonfarm/2020-05_initial.json",
        "metrics": [
            {
                "key": "2020-05.nonfarm_payrolls_change",
                "definition": "nonfarm_payrolls_change",
                "value": 2509,
                "unit": "千人",
                "period": "2020-05",
                "as_of": "2020-06-05",
                "source": "BLS",
                "kind": "reported",
            },
            {
                "key": "2020-05.unemployment_rate",
                "definition": "unemployment_rate",
                "value": 13.3,
                "unit": "%",
                "period": "2020-05",
                "as_of": "2020-06-05",
                "source": "BLS",
                "kind": "reported",
            },
            {
                "key": "2020-05.labor_force_participation_rate",
                "definition": "labor_force_participation_rate",
                "value": 60.8,
                "unit": "%",
                "period": "2020-05",
                "as_of": "2020-06-05",
                "source": "BLS",
                "kind": "reported",
            },
        ],
    },
}

NO_DATA_LISTS = {
    "0-1": "具体产品净值、收益率、费率、适当性与个人风险预算（须按产品披露和用户约束单独评估）",
    "0-2": "逆回购操作额、社融存量同比、企业中长期贷款、银行间资金利率、指数区间涨跌、银行存贷款总额",
    "0-3": "逐市场成交、清算交收时点、账户存管与投资者保护范围（须按市场、品种和合同核实）",
    "1-1": "社融存量同比、CPI 分项、美国 M2 历史序列",
    "1-2": "7 天逆回购利率、MLF、LPR、DR007、存款挂牌利率、国债收益率、企业实际融资成本、美联储利率历史序列",
    "1-3": "实时存贷款利率、债券到期收益率、STRIPS 价格与税务口径（须按币种、期限、日期和现金流接入）",
    "1-5": "资产预期收益、实现收益、历史/隐含波动率、风险溢价与最大回撤（须注明资产、窗口、频率和模型）",
    "1-6": "具体账户名义敞口、初始/维持保证金、融资利率、强平线与可追加额度（随产品、机构和规则变化）",
    "1-7": "实时买卖价差、盘口深度、融资期限、违约概率、回收率与抵押物压力价值（须按资产和压力日期接入）",
    "2-3": "逐基金单位净值、累计净值、申赎确认与到账、折溢价、费率及规模（须按具体基金与披露日接入）",
    "2-4": "逐指数实时点位、成分权重、ETF 净值、折溢价、费率及跟踪差异/误差（须按指数、基金与交易日接入）",
    "2-6": "逐转债正股价格、转股价、纯债折现率、转换价值、赎回/回售/下修条款、隐含波动率与信用利差（须按转债、正股和交易日接入）",
    "2-8": "逐证券盘口价差、深度、订单类型、成交均价、佣金税费、融资换汇与滑点（须按券商、市场、订单规模和成交时点接入）",
    "2-9": "逐股票总股本、流通股本、价格、市值、换手率、PE/PB、股息率与一致预期（须按证券、币种、交易日和财报期接入）",
    "2-10": "逐债券净价/全价、票息、YTM、修正/有效久期、凸性、收益率曲线与信用利差（须按债券、结算日和现金流口径接入）",
    "2-11": "逐发行人评级、PD/LGD/EAD、回收率、OAS、到期墙、抵押与契约及违约事件（须按债项、行业和观测期接入）",
    "2-12": "逐基金净值、累计/复权收益、费率、场内价格、折溢价、跟踪差异与误差（须按份额类别和同一时点接入）",
    "2-13": "逐基金复权收益、最大回撤、波动率、夏普、Alpha/Beta、基准与费率（须按份额、窗口、频率和费用口径接入）",
    "2-14": "具体合约结算价、合约乘数、最低交易保证金、涨跌停板、持仓限额及交割规则（随合约与交易所调整）",
    "2-15": "逐合约成交量、持仓量、结算价、基差、期限结构、仓储融资及展期成本（须按交易所、合约月和交易日接入）",
    "2-16": "逐套保/投机/套利账户名义与净敞口、基差、保证金、融资、展期和两腿成交成本（须按目的、合约月和交易日接入）",
    "2-17": "逐合约标的价格、行权价、到期日、权利金、合约乘数、隐含波动率、希腊字母、保证金与行权指派（须按交易所、合约、币种和交易时点接入）",
    "2-18": "逐货币对即期/远期报价、买卖价差、远期点、利率平价参数、交割日与换汇成交成本（须按币种对、期限和交易时点接入）",
    "2-19": "逐品种现货/期货价格、期限结构、库存、供需、实际利率、美元汇率、持仓、仓储与展期成本（须按品种、合约月、币种和交易日接入）",
    "2-20": "逐 REITs 净值/市价、NOI/FFO/AFFO、分红、资本开支、负债与折溢价，以及现金工具七日年化/万份收益、久期、WAM/WAL、费率和赎回限制（须按产品、份额、币种和披露日接入）",
    "3-0": "逐资产复权 OHLCV、技术指标、交易成本与回测结果（须固定样本、规则、信号时点和执行口径）",
    "3-3": "逐资产复权 OHLCV、高低点序列、成交密集区、突破确认阈值、回踩与失效记录（须按周期、复权和样本窗口接入）",
    "3-4": "逐资产 SMA/EMA 参数、复权收盘价、金叉死叉、震荡/趋势状态、交易成本与样本外结果（须按窗口、频率和数据源接入）",
    "3-5": "逐资产 MACD 参数、DIF/信号线/柱状图、背离判定、确认时点、成本与失效记录（须按平台、周期和复权口径接入）",
    "3-6": "逐资产复权 OHLC、RSI/KDJ/布林带参数、初始值、超买超卖阈值、带宽与信号时点（须按市场、周期、复权规则和样本窗口接入）",
    "3-7": "逐证券五档/逐档委托、撤单、成交明细、隐藏与场外成交、集合竞价、龙虎榜上榜及席位口径（须按交易所、证券、交易日和数据权限接入）",
    "3-8": "逐策略信号与成交时间戳、时点成分股、退市样本、复权行情、佣金税费、滑点、融资成本、参数试验记录及样本外结果（须按市场、频率、版本和回测窗口接入）",
    "4-1": "实际/名义 GDP、季调环比、生产法/支出法分项、平减指数、人均 GDP 与跨国 PPP 序列（须按国家、基期、频率和修订版本接入）",
    "4-2": "工业增加值、社零、固定资产投资、出口的初值/修订、名义/实际、同比/累计、量价与分项（须按指标、观测期和口径接入）",
    "4-3": "逐市场制造业/非制造业 PMI 分项、扩散指数权重、季调参数、预期值与硬数据验证序列（须按发布机构和月份接入）",
    "4-4": "逐市场 CPI/PPI/PCE 总体与核心、同比/环比/季调、分项权重与贡献、通胀预期及修订值（须按指数、频率和观测期接入）",
    "4-5": "最新一期非农、失业率、劳动参与率与平均时薪实时序列及后续修订值（另建观测期接入，不覆盖 2020-05 初值案例）",
    "4-6": "M1/M2 存量与增速、社融分项、贷款期限与加权利率、信用脉冲分子分母及修订值（须按货币口径、部门和观测期接入）",
    "4-7": "逐期限国债收益率、政策与市场利率、通胀预期、实际利率、期限利差及曲线拟合参数（须按币种、期限和交易日接入）",
    "4-8": "公开市场操作量价与期限、准备金率、MLF 等中期工具、LPR 报价与贷款加权利率及重定价数据（须按操作日、机构和合同口径接入）",
    "4-9": "联邦基金目标区间与 EFFR、SEP 与前瞻指引文本、SOMA 持仓、QE/QT 月度节奏与准备金序列（须按 FOMC 日期、证券类别和频率接入）",
    "4-10": "逐渠道政策利率、信用利差、贷款标准、资产估值、汇率、通胀预期与传导时滞参数（须按市场、频率和事件日接入）",
    "4-11": "逐政府层级税收、支出、赤字、债务存量、到期结构、平均利率、财政乘数估计与私人投资（须按预算口径、币种和观测期接入）",
    "4-12": "专项债额度与发行、资金拨付、项目开工、税费调整、行业规则文本、订单与现金流验证数据（须按预算层级、行业和公告日期接入）",
    "4-13": "逐国经常账户/金融账户分项、资本流动、外汇储备币种与估值、外债期限、汇率和进出口量价（须按 BPM 口径、币种和观测期接入）",
    "4-14": "美元指数、相对利差、对冲成本、跨境资本流动、商品供需库存、新兴市场外债与风险偏好（须按国家、期限和交易日接入）",
    "4-15": "逐政策事件公告文本、发布前一致预期、行业供需/成本/融资数据、短中长期资产反应与情景概率记录（须按事件日、行业和验证窗口接入）",
    "4-16": "增长/通胀/流动性三周期逐指标初值与修订、边际方向、周期状态、相关性、资产映射与回撤情景（须按指标、频率、国家和修订版本接入）",
    "5-1": "逐决策记录、买入成本参照点、预测概率与结果、仓位、从众指标和反方意见日志（须按账户、事件和行为偏差类型接入）",
    "5-4": "逐组合收益率、波动/下行波动、最大回撤与修复期、VaR/CVaR 模型参数、压力损失和流动性覆盖（须按窗口、频率、置信度和压力日接入）",
    "5-5": "逐基金全量持仓、收益率、相关系数、风险贡献与压力情景损失（须按披露期、窗口、频率和币种接入）",
    "5-6": "目标权重区间、底层因子暴露、风险贡献、相关性、再平衡触发与成本、杠杆保证金和变现时间（须按账户、负债和交易日接入）",
    "6-1": "逐公司业务分部、量价与留存、客户/供应商集中度、单位成本、资本开支、营运资本与投入资本回报（须按公司、分部、准则和财报期接入）",
    "6-2": "逐公司利润表、资产负债表、现金流量表及附注的期初/期末、净利润、权益、现金与合并范围（须按公司、准则、币种和财报期接入）",
    "6-3": "逐公司收入确认政策、合同余额、应收账龄与坏账、存货与减值、关联交易、审计意见及关键审计事项（须按公司、准则和财报期接入）",
    "6-4": "逐公司经营/投资/融资现金流、维持性与扩张性资本开支、受限现金、债务到期与利率、契约、担保及租赁承诺（须按公司、币种和财报期接入）",
    "6-5": "逐公司归母/合并净利润、平均权益与平均资产、净利率、周转率、权益乘数、回购及一次性损益（须按公司、准则、币种和财报期接入）",
    "6-6": "逐公司股价、股本、净债务、EPS/BVPS/收入/EBITDA、分红、同业倍数与历史分位（须按交易日、财报期、准则、币种和口径接入）",
    "6-7": "逐公司预测期收入/利润率/税率/营运资本/资本开支、WACC 参数、终值增长、净债务与股本、敏感性区间（须按公司、准则、币种、预测版本和估值日接入）",
    "7-1": "逐公司业务分部、量价、客户与供应商、三表与附注、同行倍数和历史估值分位（须按公司、行业、准则、币种和估值日接入）",
    "7-2": "逐期非农/CPI 分项、一致预期、政策利率路径、实际收益率、美元指数、美债曲线与资产反应窗口（须按指标、发布时点、期限和交易日接入）",
    "7-3": "逐期降准/LPR/MLF/社融、信贷投向与利率、财政与产业规则、行业订单/库存/盈利和资产价格（须按工具、地区、行业、公告日和口径接入）",
    "7-4": "逐账户决策日志、基准与风险预算、成交/滑点/费用、归因模型、反事实和市场因子（须按账户、策略、时间窗口和币种接入）",
}


def iso_date(value):
    return date.fromisoformat(value).isoformat()


def load_published_catalog(root):
    catalog_path = root / "src/data/course-catalog.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8-sig"))
    published = {}
    for mod in catalog.get("modules", []):
        for lesson in mod.get("lessons", []):
            if lesson.get("status") == "published":
                published[lesson["id"]] = lesson["entryId"]
    return published


def frontmatter(path):
    header = path.read_text(encoding="utf-8-sig").split("---", 2)[1]
    course = re.search(r'^id:\s*["\']?([\d-]+)["\']?\s*$', header, re.M)[1]
    reviewed = iso_date(re.search(r'^as_of:\s*["\']?(\d{4}-\d{2}-\d{2})["\']?\s*$', header, re.M)[1])
    sources = re.search(r"^sources:[ \t]*\n((?:[ \t]+- [^\n]+\n?)+)", header, re.M)
    return course, reviewed, len(sources[1].splitlines()) if sources else 0


def read_metrics(root, course, reviewed, check):
    spec = SNAPSHOT_SPECS[course]
    path = Path(spec["file"])
    doc = json.loads((root / path).read_text(encoding="utf-8-sig"))
    loaded = []
    for item in spec["metrics"]:
        key = item["key"]
        metric = doc["metrics"][key]
        for field in ("value", "definition", "period", "unit", "kind", "as_of", "source"):
            expected = item[field]
            check(metric[field] == expected, f"{course} {key}.{field} expected {expected!r}, got {metric[field]!r}")
        check(iso_date(metric["as_of"]) <= reviewed, f"{course} {key} observation exceeds review date")
        parsed_url = urlsplit(metric["source_url"])
        allowed_hosts = ALLOWED_SOURCE_HOSTS.get(metric["source"], set())
        check(
            parsed_url.scheme == "https" and (not allowed_hosts or parsed_url.hostname in allowed_hosts),
            f"{course} {key} invalid source URL {metric['source_url']!r} for source {metric['source']!r}",
        )
        check(
            any(row["source"] == metric["source"] for row in doc.get("lineage", [])),
            f"{course} {key} source {metric['source']!r} absent from snapshot lineage",
        )
        print(
            f"SNAPSHOT {course} {path.as_posix()} {key} = {metric['value']:g}{metric['unit']}"
            f" | source={metric['source']} | period={metric['period']} | as_of={metric['as_of']}"
            f" | retrieved_at={metric['retrieved_at']}"
        )
        print(f"  source_url={metric['source_url']}")
        loaded.append(metric)
    return loaded


def verify_page(root, dist, lesson, check, warnings):
    course, reviewed, sources = frontmatter(lesson)
    markup = unescape((dist / "courses" / lesson.stem / "index.html").read_text(encoding="utf-8"))
    check("本课正文待交付" not in markup, f"{course} placeholder")
    check(sources > 0 and f"本课引用来源（{sources} 条）" in markup, f"{course} citation list")
    header = re.search(r'<header class="course__head">(.*?)</header>', markup, re.S)
    check(
        header and f'<time datetime="{reviewed}">{reviewed}</time>' in header[1],
        f"{course} review date in course header",
    )

    block = re.search(r"<summary>数据快照</summary>(.*?)</details>", markup, re.S)
    snapshot = block[1] if block else ""
    check(bool(snapshot) == (course in NO_DATA_LISTS), f"{course} snapshot block mismatch")
    unavailable = NO_DATA_LISTS.get(course)
    if unavailable:
        check(f"未接入：{unavailable}</li>" in snapshot, f"{course} missing unavailable list")
        print(f"UNAVAILABLE {course} {unavailable}")

    expected_date = reviewed
    expected_period = None
    if course in SNAPSHOT_SPECS:
        metrics = read_metrics(root, course, reviewed, check)
        latest = max(metrics, key=lambda m: m["as_of"])
        expected_date = latest["as_of"]
        expected_period = latest["period"]
        check(snapshot.count("<li>") == len(metrics) + 1, f"{course} unexpected snapshot row count")
        for metric in metrics:
            expected_value = f"{metric['value']:g}{metric['unit']}"
            for text in (
                metric["label"],
                f"<strong>{expected_value}</strong>",
                f'href="{metric["source_url"]}"',
                f">{metric['source']}</a>",
                f'<time datetime="{metric["as_of"]}">{metric["as_of"]}</time>',
            ):
                check(text in snapshot, f"{course} snapshot did not render {text}")
    elif snapshot:
        check(snapshot.count("<li>") == 1, f"{course} unavailable snapshot contains extra rows")

    footer = re.search(r"<footer\b[^>]*>(.*?)</footer>", markup, re.S)
    footer_text = footer[1] if footer else ""
    display_dates = {expected_date}
    if expected_period and "数据观测期" in footer_text:
        display_dates.add(expected_period)
    check(
        any(
            f'<time datetime="{expected_date}">{display}</time>' in footer_text
            or f'<time datetime="{display}">{display}</time>' in footer_text
            for display in display_dates
        ),
        f"{course} incorrect footer date, expected {expected_period or expected_date}",
    )
    if course not in SNAPSHOT_SPECS:
        if "内容校核日" not in footer_text or "数据截至页脚标注日期" in footer_text:
            warnings.append(f"{course} 无接入数值，页脚应明确标注内容校核日")
    elif (
        "数据观测期" not in footer_text
        or not re.search(rf'<time datetime="(?:{re.escape(expected_period)}|{re.escape(expected_date)})">{re.escape(expected_period)}</time>', footer_text)
    ):
        warnings.append(f"{course} 页脚应显示数据观测期 {expected_period}")
    print(
        f"COURSE {course} | sources={sources} | review={reviewed} | footer={expected_period or expected_date}"
        f" | basis={'snapshot period/as_of' if course in SNAPSHOT_SPECS else 'content review'}"
    )
    return course


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path, help="Astro source root with data/ and src/")
    parser.add_argument("--dist", type=Path, help="built site path (default: SITE/dist)")
    parser.add_argument("--strict", action="store_true", help="fail also on misleading footer wording")
    args = parser.parse_args()
    dist = args.dist or args.site / "dist"
    errors, warnings, courses = [], [], []

    def check(condition, message):
        if not condition:
            errors.append(message)

    published_catalog = load_published_catalog(args.site)
    expected_courses = set(published_catalog.keys())

    for lesson in sorted((args.site / "src/content/courses").glob("*.mdx")):
        try:
            courses.append(verify_page(args.site, dist, lesson, check, warnings))
        except (OSError, ValueError, KeyError, TypeError, IndexError) as error:
            errors.append(f"{lesson.name}: {error}")

    check(
        set(courses) == expected_courses and len(courses) == len(expected_courses),
        f"expected published catalog courses ({len(expected_courses)}), got {len(courses)}",
    )
    for warning in warnings:
        print(f"WARN {warning}")
    for error in errors:
        print(f"FAIL {error}")
    status = int(bool(errors) or (args.strict and bool(warnings)))
    print(
        f"RESULT courses={len(courses)} errors={len(errors)} warnings={len(warnings)}"
        f" strict={args.strict} exit={status}"
    )
    return status


if __name__ == "__main__":
    raise SystemExit(main())
