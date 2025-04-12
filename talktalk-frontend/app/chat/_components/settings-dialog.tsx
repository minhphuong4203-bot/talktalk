'use client'

import { DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ModeToggle } from '@/components/ui/mode-toggle'
import { TypographyP } from '@/components/typography'

export function SettingsDialog() {
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Cài đặt</DialogTitle>
      </DialogHeader>

      <div className='flex items-center justify-between p-4 rounded-lg border'>
        <TypographyP>Giao diện</TypographyP>
        <ModeToggle />
      </div>
    </DialogContent>
  )
}