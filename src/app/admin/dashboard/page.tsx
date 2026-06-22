"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { DollarSign, Ticket, Activity, AlertCircle } from "lucide-react";

export default function Dashboard() {
  const [metrics, setMetrics] = useState({
    receitaDia: 0,
    vendas24h: 0,
    estoqueTotal: 0,
    naoUtilizados: 0
  });
  
  const [estoquePorPlano, setEstoquePorPlano] = useState<any>({});
  const [ultimasVendas, setUltimasVendas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    
    // 1. Receita e Vendas do Dia (Nas últimas 24h)
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    
    const { data: sales24h } = await supabase
      .from('sales')
      .select('amount')
      .gte('created_at', yesterday.toISOString());
      
    const receita = sales24h?.reduce((acc, sale) => acc + Number(sale.amount), 0) || 0;
    
    // 2. Estoque Total e por plano
    const { data: injetados } = await supabase
      .from('vouchers')
      .select('plan')
      .eq('status', 'injetado');
      
    const planoCount = { '1h': 0, '2h': 0, '5h': 0, '1d': 0 };
    injetados?.forEach(v => {
      planoCount[v.plan as keyof typeof planoCount]++;
    });
    
    // 3. Não utilizados
    const { count: naoUtilizadosCount } = await supabase
      .from('vouchers')
      .select('id', { count: 'exact' })
      .eq('status', 'vendido');
      
    // 4. Últimas vendas
    const { data: recentSales } = await supabase
      .from('sales')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(10);

    setMetrics({
      receitaDia: receita,
      vendas24h: sales24h?.length || 0,
      estoqueTotal: injetados?.length || 0,
      naoUtilizados: naoUtilizadosCount || 0
    });
    
    setEstoquePorPlano(planoCount);
    setUltimasVendas(recentSales || []);
    setLoading(false);
  };

  if (loading) return <div className="p-8 text-gray-500">Carregando dashboard...</div>;

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Visão Geral</h1>
      
      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="w-12 h-12 bg-green-100 text-green-600 rounded-xl flex items-center justify-center">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Receita 24h</p>
            <p className="text-2xl font-bold text-gray-800">R$ {metrics.receitaDia.toFixed(2)}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Vendas 24h</p>
            <p className="text-2xl font-bold text-gray-800">{metrics.vendas24h}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="w-12 h-12 bg-purple-100 text-purple-600 rounded-xl flex items-center justify-center">
            <Ticket className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Em Estoque</p>
            <p className="text-2xl font-bold text-gray-800">{metrics.estoqueTotal}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="w-12 h-12 bg-orange-100 text-orange-600 rounded-xl flex items-center justify-center">
            <Ticket className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Aguardando Uso</p>
            <p className="text-2xl font-bold text-gray-800">{metrics.naoUtilizados}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Estoque Status */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-gray-800 mb-4">Estoque por Plano</h2>
          <div className="space-y-4">
            {Object.entries(estoquePorPlano).map(([plano, qtd]: any) => (
              <div key={plano} className="flex items-center justify-between p-3 rounded-xl border border-gray-100 bg-gray-50">
                <span className="font-semibold text-gray-700">Plano {plano}</span>
                <div className="flex items-center gap-3">
                  <span className={`font-bold ${qtd < 10 ? 'text-red-600' : 'text-gray-800'}`}>{qtd} und.</span>
                  {qtd < 10 && <span title="Estoque Baixo!"><AlertCircle className="w-4 h-4 text-orange-500" /></span>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Ultimas Vendas */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 p-6 overflow-hidden">
          <h2 className="text-lg font-bold text-gray-800 mb-4">Últimas 10 Vendas</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-gray-500 uppercase bg-gray-50">
                <tr>
                  <th className="px-4 py-3 rounded-tl-lg rounded-bl-lg">Data</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Plano</th>
                  <th className="px-4 py-3">Voucher</th>
                  <th className="px-4 py-3 text-right rounded-tr-lg rounded-br-lg">Valor</th>
                </tr>
              </thead>
              <tbody>
                {ultimasVendas.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-6 text-gray-400">Nenhuma venda registrada.</td></tr>
                ) : (
                  ultimasVendas.map((sale) => (
                    <tr key={sale.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50">
                      <td className="px-4 py-3 text-gray-500">{new Date(sale.created_at).toLocaleString()}</td>
                      <td className="px-4 py-3 font-medium text-gray-800">{sale.customer_name}</td>
                      <td className="px-4 py-3"><span className="bg-green-100 text-green-700 px-2 py-1 rounded font-semibold">{sale.plan}</span></td>
                      <td className="px-4 py-3 font-mono text-gray-600">{sale.voucher_code}</td>
                      <td className="px-4 py-3 text-right font-bold text-gray-800">R$ {Number(sale.amount).toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
