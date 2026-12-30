'use client'

import { SERVICES, type ServiceId, type ServiceUrlInputs } from './data'

type Props = {
  values: ServiceUrlInputs
  onChange: (serviceId: ServiceId, value: string) => void
}

export function ServiceUrlFields({ values, onChange }: Props) {
  return (
    <div className="flex flex-col gap-3">
      {SERVICES.map((service) => (
        <div key={service.id}>
          <label
            htmlFor={`service-url-${service.id}`}
            className="block text-sm font-extrabold"
          >
            {service.name} の プレイリストURL
          </label>
          <input
            id={`service-url-${service.id}`}
            type="text"
            inputMode="url"
            autoCapitalize="none"
            value={values[service.id]}
            onChange={(event) => onChange(service.id, event.target.value)}
            placeholder="https://..."
            className="mt-1.5 w-full rounded-2xl border-2 border-ink bg-[#FFFCF5] px-4 py-3 text-base font-bold text-ink placeholder:text-ink/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7354E8]"
          />
        </div>
      ))}
    </div>
  )
}
