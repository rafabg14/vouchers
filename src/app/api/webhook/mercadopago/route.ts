import { NextResponse } from 'next/server';
import { MercadoPagoConfig, Payment } from 'mercadopago';
import { supabaseAdmin } from '@/lib/supabase-admin';

// Initialize Mercado Pago client
const client = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN || '' });

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get('data.id') || url.searchParams.get('id');
    const type = url.searchParams.get('type') || url.searchParams.get('topic');

    if (type !== 'payment') {
      return NextResponse.json({ message: 'Not a payment update' }, { status: 200 });
    }

    if (!id) {
      return NextResponse.json({ error: 'Missing payment ID' }, { status: 400 });
    }

    const paymentClient = new Payment(client);
    const paymentInfo = await paymentClient.get({ id });

    if (paymentInfo.status === 'approved') {
      const paymentId = paymentInfo.id!.toString();
      
      // Check if this payment was already processed
      const { data: existingSale } = await supabaseAdmin
        .from('sales')
        .select('id')
        .eq('payment_id', paymentId)
        .single();
        
      if (existingSale) {
        return NextResponse.json({ message: 'Already processed' }, { status: 200 });
      }

      // Metadata contains plan and customer details
      const metadata = paymentInfo.metadata || {};
      const plan = metadata.plan;
      const buyerName = metadata.buyer_name;
      const buyerCpf = metadata.buyer_cpf;
      const amount = paymentInfo.transaction_amount;

      if (!plan || !buyerName || !buyerCpf) {
        console.error("Missing metadata in payment", paymentInfo.id);
        return NextResponse.json({ error: 'Missing metadata' }, { status: 400 });
      }

      // Concurrency safe: try to assign a voucher
      let assignedVoucher = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        // 1. Fetch one available voucher
        const { data: vouchers } = await supabaseAdmin
          .from('vouchers')
          .select('id, code')
          .eq('plan', plan)
          .eq('status', 'injetado')
          .limit(1);

        if (!vouchers || vouchers.length === 0) {
          console.error("No vouchers available for plan", plan);
          // In a real scenario, notify admin
          return NextResponse.json({ error: 'Out of stock' }, { status: 500 });
        }

        const candidate = vouchers[0];

        // 2. Try to claim it
        const { data: updatedVoucher, error: updateError } = await supabaseAdmin
          .from('vouchers')
          .update({
            status: 'vendido',
            buyer_name: buyerName,
            buyer_cpf: buyerCpf,
            payment_id: paymentId,
            sold_at: new Date().toISOString()
          })
          .eq('id', candidate.id)
          .eq('status', 'injetado') // Condition to ensure no race condition
          .select()
          .single();

        if (updatedVoucher) {
          assignedVoucher = updatedVoucher;
          break; // Success!
        }
      }

      if (!assignedVoucher) {
        return NextResponse.json({ error: 'Failed to assign voucher after retries' }, { status: 500 });
      }

      // Record the sale
      await supabaseAdmin.from('sales').insert({
        payment_id: paymentId,
        customer_name: buyerName,
        customer_cpf: buyerCpf,
        plan: plan,
        amount: amount,
        voucher_code: assignedVoucher.code
      });

      console.log(`Payment ${paymentId} approved and voucher ${assignedVoucher.code} assigned.`);
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error('Webhook Error:', error.message);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
