"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Wifi, ShieldCheck, Zap, CreditCard, ChevronLeft, Search, Copy, CheckCircle2 } from "lucide-react";
import { createPixPayment, checkPaymentStatus, checkExistingVoucher } from "./actions";

const PLANS = [
  { id: "1h",  label: "1 Hora",   price: 2.99,  icon: <Zap className="w-6 h-6" />, tag: null },
  { id: "2h",  label: "2 Horas",  price: 4.99,  icon: <Wifi className="w-6 h-6" />, tag: null },
  { id: "5h",  label: "5 Horas",  price: 8.99,  icon: <ShieldCheck className="w-6 h-6" />, tag: "Mais popular" },
  { id: "1d",  label: "1 Dia",    price: 14.99, icon: <Wifi className="w-6 h-6" />, tag: "Melhor valor" },
];

function maskCPF(v: string) {
  return v.replace(/\D/g,"").slice(0,11)
    .replace(/(\d{3})(\d)/,"$1.$2")
    .replace(/(\d{3})(\d)/,"$1.$2")
    .replace(/(\d{3})(\d{1,2})$/,"$1-$2");
}

export default function App() {
  const [screen, setScreen] = useState("home");
  const [plan, setPlan]     = useState<any>(null);
  const [vInput, setVInput] = useState("");
  const [vMsg, setVMsg]     = useState<string | null>(null);
  const [name, setName]     = useState("");
  const [cpf, setCpf]       = useState("");
  const [errors, setErrors] = useState<any>({});
  const [method, setMethod] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  
  const [voucher, setVoucher] = useState("");
  const [copied, setCopied] = useState(false);
  
  const [pixQrCode, setPixQrCode] = useState<string | null>(null);
  const [pixQrBase64, setPixQrBase64] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<number | null>(null);

  const reset = () => {
    setScreen("home"); setPlan(null); setVInput(""); setName("");
    setCpf(""); setErrors({}); setMethod(null); setVoucher(""); setVMsg(null);
    setPixQrCode(null); setPixQrBase64(null); setPaymentId(null);
  };

  const validateForm = () => {
    const e: any = {};
    if (!name.trim()) e.name = "Campo obrigatório";
    if (cpf.replace(/\D/g,"").length < 11) e.cpf = "CPF inválido";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handlePay = async () => {
    if (!method) return;
    setProcessing(true);
    
    if (method === "pix") {
      const res = await createPixPayment(plan, name, cpf);
      if (res.success) {
        setPixQrCode(res.qr_code);
        setPixQrBase64(res.qr_code_base64);
        setPaymentId(res.payment_id);
      } else {
        alert(res.error || "Erro ao gerar Pix");
      }
    } else {
      alert("Integração com cartão requer CardForm do MP.");
    }
    
    setProcessing(false);
  };

  useEffect(() => {
    if (!paymentId || screen === "voucher") return;
    
    const interval = setInterval(async () => {
      const res = await checkPaymentStatus(paymentId);
      if (res.status === 'approved' && res.voucher) {
         setVoucher(res.voucher);
         setScreen("voucher");
         clearInterval(interval);
      }
    }, 3000);
    
    return () => clearInterval(interval);
  }, [paymentId, screen]);

  const handleCheckVoucher = async () => {
    if (!vInput.trim()) return;
    setVMsg("checking");
    const res = await checkExistingVoucher(vInput);
    if (res.valid) {
      setVMsg("ok");
    } else {
      setVMsg(res.message || "Voucher inválido");
    }
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text).catch(()=>{});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <main className="min-h-[100dvh] bg-[var(--background)] text-[var(--foreground)] font-sans selection:bg-[#ffe19c]">
      <AnimatePresence mode="wait">
        
        {/* --- HOME SCREEN --- */}
        {screen === "home" && (
          <motion.div 
            key="home"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="w-full"
          >
            {/* Header */}
            <header className="absolute top-0 left-0 w-full p-6 flex justify-between items-center z-10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-[#ff784f] text-white rounded-md flex items-center justify-center">
                  <Wifi className="w-4 h-4" />
                </div>
                <span className="font-semibold text-[#3a3042] tracking-tight">Voucher Access</span>
              </div>
            </header>

            {/* Central Hero & Plan Grid Layout */}
            <div className="max-w-5xl mx-auto min-h-[100dvh] flex flex-col items-center justify-center pt-24 pb-12 px-6">
              
              <div className="text-center mb-12">
                <h1 className="text-4xl md:text-5xl tracking-tighter leading-[1.1] font-bold text-[#3a3042]">
                  Acesso rápido à internet <span className="text-[#ff784f]">sem complicações.</span>
                </h1>
                <p className="mt-4 text-lg text-[#3a3042]/70 leading-relaxed max-w-[50ch] mx-auto">
                  Escolha um plano, pague com Pix ou cartão e receba seu código de acesso instantaneamente. Sem contratos, sem letras miúdas.
                </p>
              </div>

              {/* Plan Grid */}
              <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {PLANS.map(p => (
                  <motion.button
                    key={p.id}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98, y: 1 }}
                    onClick={() => { setPlan(p); setScreen("register"); }}
                    className="group relative flex flex-col items-center justify-center p-6 bg-white border-2 border-transparent hover:border-[#ff784f] rounded-2xl shadow-sm text-center transition-all"
                  >
                    {p.tag && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#db9d47] text-white text-[10px] uppercase tracking-widest px-3 py-1 rounded-full font-bold whitespace-nowrap">
                        {p.tag}
                      </span>
                    )}
                    <div className="text-[#ff784f] mb-4 bg-[#ff784f]/10 p-3 rounded-full">{p.icon}</div>
                    <span className="font-semibold text-[#3a3042]">{p.label}</span>
                    <span className="text-3xl font-bold tracking-tight text-[#3a3042] mt-2">
                      <span className="text-sm font-normal text-[#3a3042]/60 mr-1">R$</span>
                      {p.price.toFixed(2)}
                    </span>
                  </motion.button>
                ))}
              </div>

              {/* Existing Voucher Check */}
              <div className="mt-16 w-full max-w-md pt-8 border-t border-[#3a3042]/10">
                <p className="text-sm font-medium text-[#3a3042] mb-3 text-center">Já comprou um voucher?</p>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#3a3042]/40" />
                    <input
                      value={vInput}
                      onChange={e => { setVInput(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g,"")); setVMsg(null); }}
                      placeholder="Ex: ABCD-1234-EFGH"
                      className="w-full bg-white border border-[#3a3042]/20 rounded-xl pl-9 pr-3 py-3 text-sm font-mono focus:outline-none focus:border-[#ff784f] focus:ring-1 focus:ring-[#ff784f]"
                    />
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    onClick={handleCheckVoucher}
                    disabled={!vInput.trim() || vMsg === "checking"}
                    className="bg-[#3a3042] hover:bg-[#2c2432] text-white px-5 py-3 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                  >
                    {vMsg === "checking" ? "..." : "Resgatar"}
                  </motion.button>
                </div>
                {vMsg === "ok" && (
                  <p className="mt-3 text-[#db9d47] text-sm font-semibold flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> Voucher válido! Conectando...
                  </p>
                )}
                {vMsg && vMsg !== "checking" && vMsg !== "ok" && (
                  <p className="mt-3 text-[#ff784f] text-sm font-medium text-center">{vMsg}</p>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* --- CHECKOUT FLOW (Register & Payment) --- */}
        {(screen === "register" || screen === "payment") && (
          <motion.div 
            key="checkout"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="min-h-[100dvh] flex items-center justify-center p-4 lg:p-8"
          >
            <div className="w-full max-w-xl bg-white border border-[#3a3042]/10 rounded-3xl shadow-lg overflow-hidden flex flex-col">
              {/* Header */}
              <div className="flex items-center p-6 border-b border-[#3a3042]/5">
                <button 
                  onClick={() => screen === "payment" && !pixQrCode ? setScreen("register") : reset()} 
                  className="p-2 -ml-2 text-[#3a3042]/50 hover:text-[#3a3042] transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="flex-1 text-center font-semibold text-sm text-[#3a3042]/70">
                  {screen === "register" ? "Seus Dados" : "Pagamento Seguro"}
                </span>
                <div className="w-9" /> {/* Spacer for centering */}
              </div>

              <div className="p-6 md:p-10 flex-1">
                {/* Order Summary */}
                <div className="flex items-center justify-between mb-10 pb-6 border-b border-[#3a3042]/5">
                  <div>
                    <p className="text-sm text-[#3a3042]/50 mb-1">Plano Selecionado</p>
                    <p className="font-semibold text-lg text-[#3a3042]">{plan?.label} de acesso</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-[#3a3042]/50 mb-1">Total</p>
                    <p className="text-2xl font-bold tracking-tight text-[#3a3042]">R$ {plan?.price.toFixed(2)}</p>
                  </div>
                </div>

                {screen === "register" && (
                  <div className="space-y-5">
                    <div>
                      <label className="text-sm font-semibold text-[#3a3042] block mb-2">Nome Completo</label>
                      <input
                        type="text"
                        placeholder="Como devemos chamar você?"
                        value={name}
                        onChange={e => { setName(e.target.value); setErrors((p: any)=>({...p,name:""})); }}
                        className={`w-full bg-[#f8fafc] border rounded-xl px-4 py-3.5 text-base focus:outline-none focus:ring-2 focus:ring-[#ff784f]/30 focus:border-[#ff784f] transition-colors text-[#3a3042]
                          ${errors.name ? "border-[#ff784f] bg-[#ff784f]/5" : "border-[#3a3042]/10"}`}
                      />
                      {errors.name && <p className="text-[#ff784f] text-sm mt-1.5 font-medium">{errors.name}</p>}
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-[#3a3042] block mb-2">CPF</label>
                      <input
                        type="text"
                        placeholder="000.000.000-00"
                        value={cpf}
                        onChange={e => { setCpf(maskCPF(e.target.value)); setErrors((p: any)=>({...p,cpf:""})); }}
                        className={`w-full bg-[#f8fafc] border rounded-xl px-4 py-3.5 text-base font-mono focus:outline-none focus:ring-2 focus:ring-[#ff784f]/30 focus:border-[#ff784f] transition-colors text-[#3a3042]
                          ${errors.cpf ? "border-[#ff784f] bg-[#ff784f]/5" : "border-[#3a3042]/10"}`}
                      />
                      {errors.cpf && <p className="text-[#ff784f] text-sm mt-1.5 font-medium">{errors.cpf}</p>}
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => { if (validateForm()) setScreen("payment"); }}
                      className="w-full bg-[#ff784f] hover:bg-[#e06642] text-white py-4 rounded-xl font-bold mt-8 transition-colors flex justify-center shadow-md shadow-[#ff784f]/20"
                    >
                      Continuar para pagamento
                    </motion.button>
                  </div>
                )}

                {screen === "payment" && !pixQrCode && (
                  <div className="space-y-4">
                    <p className="text-sm font-semibold text-[#3a3042] mb-4">Escolha a forma de pagamento</p>
                    
                    <button
                      onClick={() => setMethod("pix")}
                      className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 transition-all ${method === "pix" ? "border-[#ff784f] bg-[#ff784f]/5" : "border-[#3a3042]/5 hover:border-[#3a3042]/20"}`}
                    >
                      <div className={`p-2.5 rounded-xl ${method === "pix" ? "bg-[#ff784f] text-white" : "bg-[#3a3042]/5 text-[#3a3042]/60"}`}>
                        <Zap className="w-6 h-6" />
                      </div>
                      <div className="flex-1 text-left">
                        <p className="font-semibold text-[#3a3042]">Pix</p>
                        <p className="text-sm text-[#3a3042]/60">Aprovação imediata</p>
                      </div>
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${method === "pix" ? "border-[#ff784f]" : "border-[#3a3042]/20"}`}>
                        {method === "pix" && <div className="w-2.5 h-2.5 bg-[#ff784f] rounded-full" />}
                      </div>
                    </button>

                    <button
                      onClick={() => setMethod("card")}
                      className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 transition-all ${method === "card" ? "border-[#db9d47] bg-[#db9d47]/5" : "border-[#3a3042]/5 hover:border-[#3a3042]/20"}`}
                    >
                      <div className={`p-2.5 rounded-xl ${method === "card" ? "bg-[#db9d47] text-white" : "bg-[#3a3042]/5 text-[#3a3042]/60"}`}>
                        <CreditCard className="w-6 h-6" />
                      </div>
                      <div className="flex-1 text-left">
                        <p className="font-semibold text-[#3a3042]">Cartão de Crédito</p>
                        <p className="text-sm text-[#3a3042]/60">Via Mercado Pago</p>
                      </div>
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${method === "card" ? "border-[#db9d47]" : "border-[#3a3042]/20"}`}>
                        {method === "card" && <div className="w-2.5 h-2.5 bg-[#db9d47] rounded-full" />}
                      </div>
                    </button>

                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      onClick={handlePay}
                      disabled={!method || processing}
                      className="w-full bg-[#3a3042] hover:bg-[#2c2432] disabled:opacity-50 text-white py-4 rounded-xl font-bold mt-8 transition-colors flex items-center justify-center gap-2"
                    >
                      {processing ? (
                        <div className="w-5 h-5 border-2 border-[#3a3042]/20 border-t-white rounded-full animate-spin" />
                      ) : (
                        `Pagar R$ ${plan?.price.toFixed(2)}`
                      )}
                    </motion.button>
                  </div>
                )}

                {screen === "payment" && pixQrCode && (
                  <motion.div 
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="flex flex-col items-center text-center"
                  >
                    <p className="font-semibold text-[#3a3042] mb-2">Escaneie o QR Code</p>
                    <p className="text-sm text-[#3a3042]/60 mb-8 max-w-[30ch]">Acesse o app do seu banco e escolha pagar via Pix QR Code.</p>
                    
                    <div className="p-4 bg-white border-2 border-[#ffe19c] rounded-3xl shadow-sm mb-8">
                      <img src={`data:image/jpeg;base64,${pixQrBase64}`} alt="QR Code Pix" className="w-48 h-48" />
                    </div>

                    <button
                      onClick={() => copy(pixQrCode)}
                      className="w-full flex items-center justify-center gap-2 py-3.5 bg-[#f8fafc] border border-[#3a3042]/10 hover:bg-[#3a3042]/5 text-[#3a3042] rounded-xl font-medium transition-colors"
                    >
                      {copied ? <CheckCircle2 className="w-4 h-4 text-[#ff784f]" /> : <Copy className="w-4 h-4 text-[#3a3042]/60" />}
                      {copied ? "Código copiado!" : "Copiar código Pix (Copia e Cola)"}
                    </button>

                    <div className="mt-8 flex items-center gap-3 text-sm text-[#3a3042]/50">
                      <div className="w-4 h-4 border-2 border-[#ff784f] border-t-transparent rounded-full animate-spin" />
                      Aguardando confirmação...
                    </div>
                  </motion.div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* --- VOUCHER SUCCESS SCREEN --- */}
        {screen === "voucher" && (
          <motion.div 
            key="success"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="min-h-[100dvh] flex items-center justify-center p-4"
          >
            <div className="max-w-md w-full text-center">
              <div className="w-20 h-20 bg-[#db9d47] text-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-[#db9d47]/30">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              
              <h2 className="text-3xl font-bold text-[#3a3042] tracking-tight mb-2">Tudo certo, {name.split(" ")[0]}!</h2>
              <p className="text-[#3a3042]/70 mb-10">O seu pagamento foi confirmado e a internet já está pronta para uso.</p>

              <div className="bg-white border border-[#3a3042]/10 rounded-3xl p-8 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1.5 bg-[#ff784f]" />
                <p className="text-xs font-bold uppercase tracking-widest text-[#3a3042]/40 mb-4">Seu Código de Acesso</p>
                <div className="bg-[#f8fafc] border border-[#3a3042]/10 rounded-2xl py-4 px-6 mb-6">
                  <p className="font-mono text-3xl font-bold tracking-[0.2em] text-[#3a3042]">{voucher}</p>
                </div>
                
                <button
                  onClick={() => copy(voucher)}
                  className="w-full flex items-center justify-center gap-2 py-3.5 bg-[#3a3042] hover:bg-[#2c2432] text-white rounded-xl font-medium transition-colors"
                >
                  {copied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? "Copiado com sucesso" : "Copiar código"}
                </button>
              </div>

              <div className="mt-8">
                <button onClick={reset} className="text-[#3a3042]/50 hover:text-[#3a3042] font-semibold text-sm transition-colors">
                  ← Voltar para a tela inicial
                </button>
              </div>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </main>
  );
}
