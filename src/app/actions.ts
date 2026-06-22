"use server";

import { MercadoPagoConfig, Payment, Preference } from 'mercadopago';
import { supabaseAdmin } from '@/lib/supabase-admin';

const client = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN || '' });

export async function createPixPayment(plan: any, name: string, cpf: string) {
  try {
    const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    const isSimulated = !mpToken || mpToken === '' || mpToken.includes('seu-token-aqui');

    if (isSimulated) {
      // 1. Verificar se há vouchers disponíveis do plano com status 'injetado'
      const { data: vouchers } = await supabaseAdmin
        .from('vouchers')
        .select('id, code')
        .eq('plan', plan.id)
        .eq('status', 'injetado')
        .limit(1);

      if (!vouchers || vouchers.length === 0) {
        return { 
          success: false, 
          error: `Modo Simulação: Nenhum voucher do plano "${plan.label}" está com status 'injetado' no banco. Crie e marque como injetado no painel administrativo (/admin) primeiro.`
        };
      }

      const voucherCandidate = vouchers[0];
      const mockPaymentId = Math.floor(1000000000 + Math.random() * 9000000000); // 10 dígitos aleatórios

      // 2. Tentar reservar o voucher e registrar a venda simulada
      const { data: updatedVoucher } = await supabaseAdmin
        .from('vouchers')
        .update({
          status: 'vendido',
          buyer_name: name,
          buyer_cpf: cpf,
          payment_id: mockPaymentId.toString(),
          sold_at: new Date().toISOString()
        })
        .eq('id', voucherCandidate.id)
        .eq('status', 'injetado')
        .select()
        .single();

      if (!updatedVoucher) {
        return { success: false, error: 'Erro ao reservar voucher. Tente novamente.' };
      }

      await supabaseAdmin.from('sales').insert({
        payment_id: mockPaymentId.toString(),
        customer_name: name,
        customer_cpf: cpf,
        plan: plan.id,
        amount: plan.price,
        voucher_code: updatedVoucher.code
      });

      // Retorna sucesso simulado
      const mockQrCodeBase64 = "iVBORw0KGgoAAAANSUhEUgAAAIQAAACECAYAAAB22t8SAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAHwSURBVHhe7dHBDcMgEETBq/+uvGkguXD2SBrJOnv9eDweP1hWliDKEkRZgihLEGUNoixBlCWIsoRfxsv2cDzq97/dD7KEIcoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfoYw+4X6C3uS1iWIMoSRFmCKEsQZQmiLEGUpfrt4/EDWl+WIMoSRFmCKEsQZQmiLEGUpfoHnK1j8Q6C26IAAAAASUVORK5CYII=";
      return {
        success: true,
        qr_code_base64: mockQrCodeBase64,
        qr_code: "reconcavo-voucher-simulado-pix-copia-e-cola-chave-sandbox",
        payment_id: mockPaymentId
      };
    }

    const payment = new Payment(client);
    const body = {
      transaction_amount: plan.price,
      description: `Voucher de Internet - ${plan.label}`,
      payment_method_id: 'pix',
      payer: {
        email: 'cliente@reconcavovoucher.com', // Fake email just to satisfy MP requirements
        first_name: name.split(' ')[0],
        last_name: name.split(' ').slice(1).join(' ') || '.',
        identification: {
          type: 'CPF',
          number: cpf.replace(/\D/g, '')
        }
      },
      metadata: {
        plan: plan.id,
        buyer_name: name,
        buyer_cpf: cpf
      }
    };

    const response = await payment.create({ body });
    
    return {
      success: true,
      qr_code_base64: response.point_of_interaction?.transaction_data?.qr_code_base64,
      qr_code: response.point_of_interaction?.transaction_data?.qr_code,
      payment_id: response.id
    };
  } catch (error: any) {
    console.error("Error creating Pix payment", error);
    return { success: false, error: 'Falha ao gerar Pix' };
  }
}

// Para verificação contínua do status do pagamento na tela do usuário
export async function checkPaymentStatus(paymentId: number) {
  try {
    const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    const isSimulated = !mpToken || mpToken === '' || mpToken.includes('seu-token-aqui') || paymentId.toString().length >= 10;

    if (isSimulated) {
      // No modo simulado, a venda já é inserida imediatamente na tabela sales.
      const { data } = await supabaseAdmin
        .from('sales')
        .select('voucher_code')
        .eq('payment_id', paymentId.toString())
        .single();
        
      if (data && data.voucher_code) {
        return { status: 'approved', voucher: data.voucher_code };
      }
      return { status: 'pending' };
    }

    const payment = new Payment(client);
    const info = await payment.get({ id: paymentId });
    
    if (info.status === 'approved') {
       // Se foi aprovado, buscamos na nossa tabela de Vendas se o Webhook já atuou e liberou o voucher
       const { data } = await supabaseAdmin.from('sales').select('voucher_code').eq('payment_id', paymentId.toString()).single();
       if (data && data.voucher_code) {
           return { status: 'approved', voucher: data.voucher_code };
       }
    }
    return { status: info.status };
  } catch (error) {
    return { status: 'error' };
  }
}

// Helper para quem já tem um voucher válido (checa status)
export async function checkExistingVoucher(code: string) {
  try {
    const { data } = await supabaseAdmin
        .from('vouchers')
        .select('status')
        .eq('code', code)
        .single();
        
    if (!data) return { valid: false, message: 'Voucher não encontrado.' };
    if (data.status === 'injetado') return { valid: true };
    if (data.status === 'vendido') return { valid: true }; // Vendido, mas ainda pode ser usado a depender da lógica
    if (data.status === 'utilizado') return { valid: false, message: 'Este voucher já foi utilizado.' };
    if (data.status === 'gerado') return { valid: false, message: 'Voucher inválido no momento.' };
    
    return { valid: false };
  } catch (error) {
    return { valid: false, message: 'Erro ao validar.' };
  }
}
