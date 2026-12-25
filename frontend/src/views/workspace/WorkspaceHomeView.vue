<script setup lang="ts">
import { computed, ref } from 'vue'
import scenariosImage from '@/assets/workspace/scenarios.svg'
import mapImage from '@/assets/workspace/map.svg'
import timeSeriesImage from '@/assets/workspace/time-series.svg'
import ScenarioPickerModal from '@/components/simulation/ScenarioPickerModal.vue'
import HomeCard from '@/components/workspace/HomeCard.vue'
import HomeAction from '@/components/workspace/HomeAction.vue'

const modelOpen = ref(false)
const selected = ref(['S0'])
const scenarios = computed(() => (selected.value.length ? selected.value : ['S0']))
</script>

<template>
  <div class="workspace-home">
    <header>
      <img src="/favicon-48.png" width="35" height="35" alt="" />
      <h1>CityTherm</h1>
    </header>

    <div class="sections">
      <section>
        <h2>Simulation setup</h2>

        <HomeCard :image="scenariosImage" title="Scenarios" subtitle="The 22 scenarios, no data">
          <HomeAction
            title="3D model"
            subtitle="Geometry and materials"
            aria-haspopup="dialog"
            @click="modelOpen = true"
          />
        </HomeCard>
      </section>

      <section>
        <h2>Simulation results: select a plot type</h2>

        <div class="plots">
          <HomeCard :image="mapImage" title="Map" subtitle="One hour, one plane">
            <HomeAction
              title="One scenario"
              subtitle="Several variables"
              :state="{ plotType: 'map' }"
            />
            <HomeAction
              title="Several scenarios"
              subtitle="One variable, common color scale"
              :state="{ plotType: 'map', scenarios }"
              open-scenario-picker
            />
            <HomeAction
              title="Difference map"
              subtitle="Scenario minus reference"
              :state="{ plotType: 'differenceMap', scenario: 'S1_1', reference: 'S0' }"
            />
          </HomeCard>

          <HomeCard :image="timeSeriesImage" title="Time series" subtitle="24 hours at one point">
            <HomeAction
              title="Point"
              subtitle="One or more scenarios"
              :state="{
                plotType: 'timeSeries',
                scenarios,
                point: 'urban_canyon_windward_human_height'
              }"
            />
            <HomeAction
              title="Depth profile"
              subtitle="Soil temperature at several depths"
              :state="{
                plotType: 'depthProfile',
                scenario: scenarios.length === 1 ? scenarios[0] : 'S0',
                point: 'urban_canyon_windward_underground'
              }"
            />
          </HomeCard>
        </div>
      </section>
    </div>
  </div>

  <ScenarioPickerModal v-model="selected" v-model:open="modelOpen" />
</template>
<style scoped>
.workspace-home {
  --page-padding: clamp(12px, 2.7vw, 32px);
  --card-padding: clamp(12px, 1.65vw, 21px);
  --card-gap: clamp(12px, 2vw, 22px);
  --rule: #dce2eb;
  --muted: #536173;
  --blue: #155bb1;
  --tint: #ebf3fc;

  min-height: 100dvh;
  background: #f6f8fb;
  color: #192637;
  font:
    14px/1.4 Roboto,
    'Helvetica Neue',
    Arial,
    sans-serif;
}

header {
  display: flex;
  align-items: center;
  gap: 10px;
  background: white;
  padding: 12px var(--page-padding);
  border-bottom: 1px solid var(--rule);
}

h1 {
  font-size: 21px;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.65px;
}

h2 {
  font-size: clamp(16px, 2vw, 21px);
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: -0.42px;
  margin-bottom: 15px;
}

.sections {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2.25fr);
  gap: calc(var(--card-gap) * 1.5);
  padding: var(--page-padding) var(--page-padding) calc(var(--page-padding) * 1.3);
}

.plots {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: var(--card-gap);
}

@media (max-width: 810px) {
  .sections {
    gap: 18px;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2.35fr);
  }

  .plots {
    gap: 12px;
  }
}

@media (max-width: 690px) {
  .sections {
    grid-template-columns: 1fr;
    gap: 21px;
  }

  h2 {
    margin-bottom: 10px;
  }
}

@media (max-width: 480px) {
  .plots {
    grid-template-columns: 1fr;
  }
}
</style>
