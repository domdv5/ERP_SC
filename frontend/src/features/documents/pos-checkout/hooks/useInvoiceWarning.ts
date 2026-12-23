import { useState } from 'react'

interface UseInvoiceWarningArgs {
  official: boolean
  confirmSale: () => Promise<void>
}

export function useInvoiceWarning({ official, confirmSale }: UseInvoiceWarningArgs) {
  const [isWarningOpen, setIsWarningOpen] = useState(false)

  const requestConfirm = () => {
    if (official) setIsWarningOpen(true)
    else void confirmSale()
  }

  // Se cierra también si falla: los avisos de stock o cupo deben quedar a la vista
  const acceptWarning = async () => {
    try {
      await confirmSale()
    } finally {
      setIsWarningOpen(false)
    }
  }

  const cancelWarning = () => setIsWarningOpen(false)

  return { isWarningOpen, requestConfirm, acceptWarning, cancelWarning }
}
