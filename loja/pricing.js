export function priceTotals(subtotal, config, coupon, delivery) {
  const discount =
    coupon && coupon === config.coupon
      ? Math.round((subtotal * config.percent) / 100)
      : 0
  const shipping =
    delivery === 'entrega' && subtotal > 0 && subtotal < config.freeFrom
      ? config.freight
      : 0
  return { subtotal, discount, shipping, total: subtotal - discount + shipping }
}
