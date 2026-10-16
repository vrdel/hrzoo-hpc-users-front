import React, { useEffect, useState } from 'react';
import { FormattedMessage } from 'react-intl';


function Countdown({ expiresAt }) {
  const deadline = Date.parse(expiresAt)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    setNow(Date.now())
    if (!Number.isFinite(deadline) || deadline <= Date.now()) return
    const interval = setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= deadline) clearInterval(interval)
    }, 1000)
    return () => clearInterval(interval)
  }, [deadline])

  if (!Number.isFinite(deadline)) return null
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000))
  if (remaining === 0) {
    return <FormattedMessage
      id="invitation.expired"
      defaultMessage="Pozivnica je istekla"
      description="membership-invitation-expired"
    />
  }

  const days = Math.floor(remaining / 86400)
  const hours = Math.floor(remaining % 86400 / 3600)
  const minutes = Math.floor(remaining % 3600 / 60)
  const seconds = remaining % 60
  const clock = [hours, minutes, seconds].map(value => String(value).padStart(2, '0')).join(':')

  return <FormattedMessage
    id="invitation.expiresIn"
    defaultMessage="Istječe za: {days} d {clock}"
    description="membership-invitation-expiry-countdown"
    values={{ days, clock }}
  />
}


export default function InvitationExpiryCountdown({ invitations, email }) {
  const emails = (email || '').split(';').map(value => value.trim())
  const matching = (invitations || []).filter(invitation =>
    emails.includes(invitation.email) && Number.isFinite(Date.parse(invitation.expires_at))
  )

  return matching.map(invitation => (
    <div key={invitation.email} className="text-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>
      {matching.length > 1 && <div>{invitation.email}</div>}
      <Countdown expiresAt={invitation.expires_at} />
    </div>
  ))
}
