import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { idr } from '../lib/format'

export type CashPoint = { month: string; masuk: number; keluar: number }

export default function CashFlowChart({ data }: { data: CashPoint[] }) {
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4DACA" />
          <XAxis
            dataKey="month"
            tick={{ fontSize: 10, fill: '#736A60' }}
            axisLine={{ stroke: '#DCD1C0' }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={v => (v >= 1000000 ? v / 1000000 + 'jt' : v)}
            tick={{ fontSize: 10, fill: '#736A60' }}
            axisLine={false}
            tickLine={false}
            width={38}
          />
          <Tooltip
            formatter={(v: any) => idr(Number(v))}
            contentStyle={{
              borderRadius: 10,
              border: '1px solid #DCD1C0',
              fontSize: 11,
              background: '#FBF8F3',
            }}
          />
          <Bar dataKey="masuk" name="Penerimaan" fill="#3E6B57" radius={[4, 4, 0, 0]} />
          <Bar dataKey="keluar" name="Pengeluaran" fill="#8A5A16" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
