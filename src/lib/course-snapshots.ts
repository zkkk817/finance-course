import cpi from '../../data/macro/cn/cpi/2025-01_2026-10.json';
import m2 from '../../data/macro/cn/m2/2025-01_2026-10.json';

interface SnapshotMetric {
  label: string;
  value: number;
  unit: string;
  as_of: string;
  source: string;
  source_url: string;
}

interface CourseSnapshot {
  metrics?: SnapshotMetric[];
  unavailable: string;
}

export const courseSnapshots: Partial<Record<string, CourseSnapshot>> = {
  '0-2': {
    metrics: [cpi.metrics['2026-10.cpi_yoy']],
    unavailable: '逆回购操作额、社融存量同比、企业中长期贷款、银行间资金利率、指数区间涨跌、银行存贷款总额',
  },
  '1-1': {
    metrics: [m2.metrics['2026-10.m2_yoy']],
    unavailable: '社融存量同比、CPI 分项、美国 M2 历史序列',
  },
  '1-2': {
    unavailable: '7 天逆回购利率、MLF、LPR、DR007、存款挂牌利率、国债收益率、企业实际融资成本、美联储利率历史序列',
  },
};
