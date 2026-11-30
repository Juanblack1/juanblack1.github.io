export function graphic(id) {
  const start =
    '<svg aria-hidden="true" viewBox="0 0 400 177" preserveAspectRatio="xMidYMid slice">'
  if (id === 'atlas-de-rotas') {
    const blocks = Array.from(
      { length: 48 },
      (_, i) =>
        '<rect x="' +
        ((i % 8) * 56 - 12) +
        '" y="' +
        (Math.floor(i / 8) * 42 - 18) +
        '" width="44" height="31" rx="2.5"/>',
    ).join('')
    return (
      start +
      '<rect width="400" height="177" fill="#2341bb"/><g transform="rotate(-12 200 89)" fill="#3c59c9" stroke="#7183d6" stroke-width=".8">' +
      blocks +
      '</g><path d="M-20 131 98 106 91 77 199 54 207 88 289 70 299 115 421 90" fill="none" stroke="#ffa252" stroke-width="6" stroke-linejoin="round"/><g fill="#ffedce" stroke="#ea782f" stroke-width="3"><circle cx="98" cy="106" r="7"/><circle cx="199" cy="54" r="7"/><circle cx="299" cy="115" r="7"/></g></svg>'
    )
  }
  if (id === 'pulso-de-caixa')
    return (
      start +
      '<rect width="400" height="177" fill="#cadfc5"/><g stroke="#8fb096" stroke-width=".8"><path d="M0 40h400M0 75h400M0 110h400M0 145h400M38 0v177m51-177v177m51-177v177m51-177v177m51-177v177m51-177v177m51-177v177"/></g><path d="M-20 151 46 117 105 134 156 94 207 99 259 65 311 82 369 40 418 51" fill="none" stroke="#6a8b68" stroke-width="3" stroke-dasharray="6 5"/><path d="M-18 145 46 125 105 134 156 83 207 98 259 57 311 62 369 27 420 34" fill="none" stroke="#204e39" stroke-width="5"/><g fill="#f3f1ce" stroke="#28523c" stroke-width="3"><circle cx="105" cy="134" r="6"/><circle cx="259" cy="57" r="6"/><circle cx="369" cy="27" r="6"/></g></svg>'
    )
  return (
    start +
    '<rect width="400" height="177" fill="#edb48d"/><g stroke="#965a3d" fill="none" stroke-width="1.8"><path d="M0 88h90q12 0 12-12V46q0-10 12-10h63m-75 51h77m-77 0v39q0 10 12 10h63M242 36h30q12 0 12 12v27q0 12 12 12h120m-132 0v38q0 11-12 11h-31"/></g><g stroke="#884f34" stroke-width="2"><rect x="168" y="19" width="76" height="32" rx="6" fill="#fbdec5"/><rect x="174" y="70" width="81" height="33" rx="6" fill="#633720"/><rect x="168" y="120" width="75" height="32" rx="6" fill="#fbdec5"/></g><g stroke="#b87b54" stroke-width="3"><path d="M182 35h36m-36 101h37"/></g><path d="M188 86h43" stroke="#f2c7a7" stroke-width="3"/><circle cx="101" cy="87" r="7" fill="#7d4429"/><circle cx="292" cy="86" r="5" fill="#8b4c2e"/></svg>'
  )
}
