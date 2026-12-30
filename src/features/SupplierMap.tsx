// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- needed for L.heatLayer types
/// <reference types="leaflet.heat" />
import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet.heat'
import 'leaflet/dist/leaflet.css'
import type { Point } from '../../shared/pokhara'

export interface Pin extends Point { id: number; label: string; exact: boolean; open: boolean }

export default function SupplierMap({ pins, me, nearest }: { pins: Pin[]; me?: Point; nearest?: Pin }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map>(null)
  const layer = useRef<L.LayerGroup>(null)
  const fitted = useRef('')
  useEffect(() => {
    const m = L.map(box.current!, { scrollWheelZoom: false }).setView([28.215, 83.98], 12)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m)
    map.current = m
    layer.current = L.layerGroup().addTo(m)
    return () => { m.remove(); fitted.current = '' }
  }, [])
  useEffect(() => {
    const m = map.current!, g = layer.current!
    g.clearLayers()
    if (pins.length) L.heatLayer(pins.map(p => [p.lat, p.lng, 1]), { radius: 38, blur: 28, maxZoom: 13 }).addTo(g)
    for (const p of pins) {
      // A text node, so a shop name can never run as HTML.
      const tip = document.createElement('span')
      tip.textContent = p.label
      L.circleMarker([p.lat, p.lng], { radius: 7, weight: 2, color: '#fff', fillOpacity: 1, fillColor: p.open ? '#1f7a4d' : '#8a8a84', dashArray: p.exact ? undefined : '3' }).bindPopup(tip).addTo(g)
    }
    if (me) L.circleMarker([me.lat, me.lng], { radius: 8, color: '#fff', fillColor: '#1d5fd1', fillOpacity: 1 }).addTo(g)
    if (me && nearest) L.polyline([[me.lat, me.lng], [nearest.lat, nearest.lng]], { color: '#1d5fd1', dashArray: '6 8' }).addTo(g)
    // Refit only when the selection changes, not on each 10-second refresh.
    const key = `${pins.map(p => `${p.id}:${p.lat}`)}|${me?.lat}`
    if (key !== fitted.current && pins.length) m.fitBounds(L.latLngBounds([...pins, ...(me ? [me] : [])].map(p => [p.lat, p.lng])), { padding: [30, 30], maxZoom: 15 })
    fitted.current = key
  }, [pins, me, nearest])
  return <div ref={box} className="supplier-map" />
}
