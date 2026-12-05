import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cable,
  Cpu,
  Gauge,
  Network,
  Wrench,
} from 'lucide-react';
import {
  CNG_GEN1_TOPOLOGIES,
  type CngGen1TopologySpec,
} from '../../lib/masterEncyclopedia/notebook6ChatsSession4Shared';

interface Props {
  className?: string;
}

export const Session4CngTopologyWidget: React.FC<Props> = ({ className = '' }) => {
  const [selectedId, setSelectedId] = useState<CngGen1TopologySpec['id']>('omvl');

  const activeSpec = useMemo(
    () => CNG_GEN1_TOPOLOGIES.find((item) => item.id === selectedId) || CNG_GEN1_TOPOLOGIES[0],
    [selectedId]
  );

  const isCanBus = activeSpec.busProtocol.startsWith('CAN');
  const hasExternalModules = activeSpec.id === 'omvl';

  return (
    <section
      dir="rtl"
      data-testid="s4-cng-topology-widget"
      className={`rounded-2xl border border-[#D8D1C4] dark:border-[#263142] bg-[#FAF8F5] dark:bg-[#0F141C] p-4 sm:p-5 ${className}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAE4D9] dark:border-[#222D3D] pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white">
              <Network className="h-4 w-4" />
            </span>
            <h4 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
              کاوشگر تعاملی توپولوژی دوگانه‌سوز نسل اول (معماری Add-on Master-Slave)
            </h4>
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#A8B3C5]">
            مقایسه مسیر سیگنال، جایگاه امولاتور/ادوانسر و نقاط افت ولتاژ دسته‌سیم رابط در OMVL، لندی‌رنزو، SAX500 و زیمنس ۳ سوکت کور
          </p>
        </div>

        {/* Selector Tabs */}
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="انتخاب توپولوژی گاز نسل اول">
          {CNG_GEN1_TOPOLOGIES.map((spec) => {
            const active = spec.id === activeSpec.id;
            return (
              <button
                key={spec.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`s4-cng-tab-${spec.id}`}
                onClick={() => setSelectedId(spec.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                  active
                    ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                    : 'border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] text-[#3E3934] dark:text-[#CBD5E1] hover:bg-[#F3EFE6] dark:hover:bg-[#1E293B]'
                }`}
              >
                {spec.id === 'omvl'
                  ? 'OMVL (۵۶ پایه)'
                  : spec.id === 'landirenzo'
                    ? 'لندی‌رنزو LC02/Omegas'
                    : spec.id === 'sax500'
                      ? 'والئو SAX500 (CAN)'
                      : 'زیمنس ۳ سوکت کور'}
              </button>
            );
          })}
        </div>
      </div>

      {/* SVG Master-Slave Interactive Architecture Diagram */}
      <div className="mt-4 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
            دیاگرام جریان سیگنال: {activeSpec.nameFa} ({activeSpec.yearsFa})
          </span>
          <span className="font-mono text-[10.5px] font-bold text-[#57534E] dark:text-[#CBD5E1]" dir="ltr">
            BUS: {activeSpec.busProtocol}
          </span>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox="0 0 760 205"
            className="h-auto min-w-[620px] w-full"
            role="img"
            aria-label={`دیاگرام Master-Slave سیستم ${activeSpec.nameFa}`}
          >
            {/* Sensors Box (Left) */}
            <rect
              x="16"
              y="32"
              width="148"
              height="136"
              rx="10"
              className="fill-[#FAF8F5] dark:fill-[#111720] stroke-[#C9C1B2] dark:stroke-[#334155]"
              strokeWidth="1.5"
            />
            <text x="90" y="58" textAnchor="middle" className="fill-[#1A1816] dark:fill-[#E8ECF2] text-[12px] font-bold">
              سنسورهای پایه موتور
            </text>
            <text x="90" y="82" textAnchor="middle" className="fill-[#57534E] dark:fill-[#A8B3C5] text-[10.5px] font-mono">
              CKP · CTS · MAP
            </text>
            <text x="90" y="102" textAnchor="middle" className="fill-[#57534E] dark:fill-[#A8B3C5] text-[10.5px] font-mono">
              TPS · O2 Sensor
            </text>
            <line x1="34" y1="118" x2="146" y2="118" className="stroke-[#E2DDD3] dark:stroke-[#263142]" strokeWidth="1" />
            <text x="90" y="138" textAnchor="middle" className="fill-[#1E3A5F] dark:fill-[#7EB3F5] text-[10px] font-semibold">
              ورودی مستقیم به Master
            </text>

            {/* Arrow Sensors -> Master */}
            <line x1="164" y1="100" x2="206" y2="100" className="stroke-[#1E3A5F] dark:stroke-[#7EB3F5]" strokeWidth="2" />
            <polygon points="206,95 216,100 206,105" className="fill-[#1E3A5F] dark:fill-[#7EB3F5]" />

            {/* Master ECU Box */}
            <rect
              x="218"
              y="22"
              width="180"
              height="156"
              rx="12"
              className="fill-[#EEF4FA] dark:fill-[#152438] stroke-[#1E3A5F] dark:stroke-[#4F8FEA]"
              strokeWidth="2"
            />
            <text x="308" y="48" textAnchor="middle" className="fill-[#1E3A5F] dark:fill-[#7EB3F5] text-[12.5px] font-extrabold">
              ایسیو بنزین (MASTER)
            </text>
            <text x="308" y="70" textAnchor="middle" className="fill-[#1A1816] dark:fill-[#E8ECF2] text-[10.5px] font-semibold">
              {activeSpec.id === 'omvl'
                ? 'S2000-10 / S2000-11'
                : activeSpec.id === 'landirenzo'
                  ? 'Valeo S2000 / M7.4.4'
                  : activeSpec.id === 'sax500'
                    ? 'PL4 / EMS3132'
                    : 'Siemens CI4+CNG'}
            </text>
            <rect
              x="234"
              y="88"
              width="148"
              height="32"
              rx="6"
              className="fill-white dark:fill-[#0F1722] stroke-[#CBD5E1] dark:stroke-[#334155]"
              strokeWidth="1"
            />
            <text x="308" y="108" textAnchor="middle" className="fill-[#3E3934] dark:fill-[#CBD5E1] text-[10px]">
              فرمان کویل، استپر و بنزین
            </text>
            <rect
              x="234"
              y="128"
              width="148"
              height="34"
              rx="6"
              className="fill-[#FCF7EA] dark:fill-[#2A2010] stroke-[#E7D8B6] dark:stroke-[#5C4418]"
              strokeWidth="1"
            />
            <text x="308" y="149" textAnchor="middle" className="fill-[#78350F] dark:fill-[#FCD34D] text-[10px] font-semibold">
              نقطه ریمپ آوانس و فن
            </text>

            {/* Bus Connection Between Master & Slave */}
            {isCanBus ? (
              <>
                <line x1="398" y1="86" x2="548" y2="86" className="stroke-[#059669] dark:stroke-[#34D399]" strokeWidth="2.5" />
                <line x1="398" y1="112" x2="548" y2="112" className="stroke-[#059669] dark:stroke-[#34D399]" strokeWidth="2.5" />
                <polygon points="546,81 556,86 546,91" className="fill-[#059669] dark:fill-[#34D399]" />
                <polygon points="404,107 394,112 404,117" className="fill-[#059669] dark:fill-[#34D399]" />
                <rect
                  x="420"
                  y="62"
                  width="106"
                  height="20"
                  rx="4"
                  className="fill-[#ECFDF5] dark:fill-[#102920] stroke-[#10B981]"
                  strokeWidth="1"
                />
                <text x="473" y="75" textAnchor="middle" className="fill-[#065F46] dark:fill-[#6EE7B7] text-[9.5px] font-mono font-bold">
                  CAN-H / CAN-L
                </text>
                <text x="473" y="132" textAnchor="middle" className="fill-[#065F46] dark:fill-[#6EE7B7] text-[9.5px] font-semibold">
                  امولاتور و ادوانسر مجتمع
                </text>
              </>
            ) : (
              <>
                <line
                  x1="398"
                  y1="72"
                  x2="548"
                  y2="72"
                  className="stroke-[#B45309] dark:stroke-[#F59E0B]"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
                <line
                  x1="398"
                  y1="128"
                  x2="548"
                  y2="128"
                  className="stroke-[#B45309] dark:stroke-[#F59E0B]"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
                <polygon points="546,67 556,72 546,77" className="fill-[#B45309] dark:fill-[#F59E0B]" />
                <polygon points="546,123 556,128 546,133" className="fill-[#B45309] dark:fill-[#F59E0B]" />
                <rect
                  x="414"
                  y="44"
                  width="120"
                  height="22"
                  rx="4"
                  className="fill-[#FEF3C7] dark:fill-[#3A2D10] stroke-[#D97706]"
                  strokeWidth="1"
                />
                <text x="474" y="59" textAnchor="middle" className="fill-[#92400E] dark:fill-[#FCD34D] text-[9.5px] font-bold">
                  {hasExternalModules ? 'امولاتور فیزیکی خارجی' : 'دسته‌سیم رابط Point-to-Point'}
                </text>
                <rect
                  x="414"
                  y="136"
                  width="120"
                  height="22"
                  rx="4"
                  className="fill-[#FEF3C7] dark:fill-[#3A2D10] stroke-[#D97706]"
                  strokeWidth="1"
                />
                <text x="474" y="151" textAnchor="middle" className="fill-[#92400E] dark:fill-[#FCD34D] text-[9.5px] font-bold">
                  {hasExternalModules ? 'ادوانسر جرقه خارجی' : 'افت ولتاژ کانکتور رابط'}
                </text>
              </>
            )}

            {/* Slave CNG ECU Box (Right) */}
            <rect
              x="558"
              y="22"
              width="186"
              height="156"
              rx="12"
              className="fill-[#F6F9F4] dark:fill-[#13221B] stroke-[#15803D] dark:stroke-[#34D399]"
              strokeWidth="2"
            />
            <text x="651" y="48" textAnchor="middle" className="fill-[#14532D] dark:fill-[#6EE7B7] text-[12.5px] font-extrabold">
              ایسیو گاز (SLAVE)
            </text>
            <text x="651" y="70" textAnchor="middle" className="fill-[#1A1816] dark:fill-[#E8ECF2] text-[10.5px] font-semibold">
              {activeSpec.id === 'omvl'
                ? 'OMVL (56-Pin)'
                : activeSpec.id === 'landirenzo'
                  ? 'LC02 / Omegas'
                  : activeSpec.id === 'sax500'
                    ? 'Valeo SAX500 (32-Pin)'
                    : 'Siemens 3-Socket Blind'}
            </text>
            <rect
              x="574"
              y="88"
              width="154"
              height="32"
              rx="6"
              className="fill-white dark:fill-[#0F1722] stroke-[#CBD5E1] dark:stroke-[#334155]"
              strokeWidth="1"
            />
            <text x="651" y="108" textAnchor="middle" className="fill-[#3E3934] dark:fill-[#CBD5E1] text-[10px]">
              فشار ریل CNG + دمای گاز
            </text>
            <rect
              x="574"
              y="128"
              width="154"
              height="34"
              rx="6"
              className="fill-[#ECFDF5] dark:fill-[#102920] stroke-[#A7F3D0] dark:stroke-[#234C36]"
              strokeWidth="1"
            />
            <text x="651" y="149" textAnchor="middle" className="fill-[#14532D] dark:fill-[#6EE7B7] text-[10px] font-semibold">
              فرمان سوزن‌های انژکتور گاز
            </text>
          </svg>
        </div>
      </div>

      {/* Spec Grid */}
      <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3.5 space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
            <Cpu className="h-3.5 w-3.5" />
            <span>جفت‌سازی سخت‌افزاری و ماژول‌های جانبی</span>
          </div>
          <dl className="space-y-1.5 text-[11.5px]">
            <div>
              <dt className="font-bold text-[#6B645B] dark:text-[#8E9BB0]">خودروها:</dt>
              <dd className="text-[#1A1816] dark:text-[#E8ECF2]">{activeSpec.vehiclesFa}</dd>
            </div>
            <div>
              <dt className="font-bold text-[#6B645B] dark:text-[#8E9BB0]">فرمانده (Master):</dt>
              <dd className="text-[#1A1816] dark:text-[#E8ECF2]">{activeSpec.masterEcuFa}</dd>
            </div>
            <div>
              <dt className="font-bold text-[#6B645B] dark:text-[#8E9BB0]">فرمان‌بردار (Slave):</dt>
              <dd className="text-[#1A1816] dark:text-[#E8ECF2]">
                {activeSpec.slaveEcuFa} · {activeSpec.pinsCountFa}
              </dd>
            </div>
            <div>
              <dt className="font-bold text-[#6B645B] dark:text-[#8E9BB0]">امولاتور و ادوانسر:</dt>
              <dd className="text-[#1A1816] dark:text-[#E8ECF2]">
                {activeSpec.emulatorStatusFa} · {activeSpec.advancerStatusFa}
              </dd>
            </div>
          </dl>
          <div className="flex items-start gap-1.5 rounded-lg border border-[#E7D8B6] dark:border-[#5C4418] bg-[#FCF7EA] dark:bg-[#2A2010] px-2.5 py-2 text-[11px] leading-5 text-[#78350F] dark:text-[#FCD34D]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{activeSpec.casingAndIngressRiskFa}</span>
          </div>
        </div>

        <div className="space-y-3">
          {/* Signal Flow Steps */}
          <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
              <Gauge className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
              <span>زنجیره عملکرد و جریان سیگنال</span>
            </div>
            <ol className="list-decimal pr-4 space-y-1 text-[11.5px] leading-5 text-[#3E3934] dark:text-[#CBD5E1]">
              {activeSpec.signalFlowStepsFa.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>

          {/* Voltage Drop Hotspots & Remap Priorities */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl border border-[#EBCAC4] dark:border-[#5C2626] bg-[#FDF5F3] dark:bg-[#231416] p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold text-[#9A3412] dark:text-[#FCA5A5]">
                <Cable className="h-3.5 w-3.5" />
                <span>نقاط بحرانی افت ولتاژ دسته‌سیم</span>
              </div>
              <ul className="list-disc pr-4 space-y-1 text-[11px] leading-5 text-[#5C2318] dark:text-[#FECACA]">
                {activeSpec.voltageDropHotspotsFa.map((spot, idx) => (
                  <li key={idx}>{spot}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[#D4E5D9] dark:border-[#234C36] bg-[#F4FAF6] dark:bg-[#102118] p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold text-[#14532D] dark:text-[#6EE7B7]">
                <Wrench className="h-3.5 w-3.5" />
                <span>اولویت‌های ریمپ Master</span>
              </div>
              <ul className="list-disc pr-4 space-y-1 text-[11px] leading-5 text-[#1E4630] dark:text-[#A7F3D0]">
                {activeSpec.remapPrioritiesFa.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
