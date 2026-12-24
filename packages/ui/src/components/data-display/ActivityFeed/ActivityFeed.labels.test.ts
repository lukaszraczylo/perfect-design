import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { ConfigProvider } from '../../layout/ConfigProvider'
import { Timeline, TimelineItem } from '../Timeline'
import { TrendBadge } from '../TrendBadge'
import { ActivityFeed } from './index'

const events = [{ id: 1, action: 'ran', time: 'soon', tone: 'danger' as const, details: 'd' }]
const inProvider = (labels: Record<string, string>, child: () => unknown) => mount(ConfigProvider, { props: { labels }, slots: { default: child as never } })

describe('data display texts from ConfigProvider', () => {
  it('ActivityFeed', async () => {
    const w = inProvider(
      { 'activityFeed.showDetails': 'Zeigen', 'activityFeed.hideDetails': 'Verbergen', 'activityFeed.danger': 'Fehler', 'activityFeed.detailsFor': 'zu {summary}', 'activityFeed.undated': 'Ohne Datum', 'activityFeed.loadMore': 'Mehr', 'activityFeed.loading': 'Lädt' },
      () => h(ActivityFeed, { label: 'Log', events, variant: 'grouped', hasMore: true }),
    )
    expect(w.find('[data-slot="activity-feed-tone"]').text()).toBe('Fehler.')
    expect(w.find('[data-slot="activity-feed-group-title"]').text()).toBe('Ohne Datum')
    expect(w.find('[data-slot="activity-feed-load-more"]').text()).toBe('Mehr')
    const toggle = w.find('[data-slot="activity-feed-toggle"]')
    expect(toggle.text()).toBe('Zeigen zu ran')
    await toggle.trigger('click')
    expect(toggle.text()).toBe('Verbergen zu ran')
  })

  it('ActivityFeed empty text and loading status', () => {
    const w = inProvider({ 'activityFeed.empty': 'Leer', 'activityFeed.loading': 'Lädt' }, () => h(ActivityFeed, { label: 'Log', loading: true }))
    expect(w.find('[data-slot="activity-feed-empty"]').text()).toBe('Leer')
    expect(w.find('[role="status"]').text()).toBe('Lädt')
  })

  it('TimelineItem status and TrendBadge', () => {
    const w = inProvider({ 'timeline.success': 'Erledigt', 'trendBadge.increaseOf': 'Anstieg {value}', 'trendBadge.noData': 'Leer' }, () =>
      h('div', [h(Timeline, () => h(TimelineItem, { title: 't', status: 'success' })), h(TrendBadge, { value: 2 }), h(TrendBadge, { value: null })]),
    )
    expect(w.find('[data-slot="timeline-status"]').text()).toBe('Erledigt.')
    expect(w.findAll('[data-slot="trend-badge-sr"]').map((n) => n.text())).toEqual(['Anstieg 2', 'Leer'])
  })
})
