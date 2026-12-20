import type { WidgetSpec } from './types';
import { LogicLab, QuantifierLab, ResolutionLab } from './LogicWidgets';
import { FunctionLab, LatticeLab, RelationLab, VennLab } from './SetRelationWidgets';
import { CatalanLab, CountingLab, PartitionLab, StarsBarsLab } from './CountingWidgets';
import { GeneratingFunctionLab, RecurrenceLab } from './RecurrenceWidgets';
import { ColoringLab, GraphLab, MatchingLab, PlanarityLab, TreePruferLab } from './GraphWidgets';
import { GroupLab } from './GroupWidgets';
import { ProofSortLab } from './ProofWidgets';
import { EigenLab, LuLab, MarkovLab, MatrixMapLab, RrefLab, SystemLab } from './LinearAlgebraWidgets';
import { SvdLab } from './SvdWidgets';
import { LimitLab, RiemannLab, TangentLab, TaylorLab } from './CalculusWidgets';
import { MvtLab } from './MvtWidgets';
import { BayesLab, CltLab, DistLab } from './ProbabilityWidgets';
import { InferenceLab } from './StatsWidgets';
import { BasesLab, IeeeLab, TwosLab } from './NumberWidgets';
import { KMapLab } from './KMapWidgets';
import { GatesLab } from './GateWidgets';
import { HazardLab } from './HazardWidgets';
import { FlipFlopTimingLab } from './TimingWidgets';
import { FunctionGeneratorLab } from './FunctionGenWidgets';
import { FsmLab } from './FsmWidgets';
import { AddressingLab } from './IsaWidgets';
import { TlbLab } from './TlbWidgets';
import { InstructionFormatLab } from './FormatWidgets';
import { DatapathLab } from './DatapathWidgets';
import { CacheLab } from './CacheWidgets';
import { InterruptTimelineLab, IoRaceLab } from './IoWidgets';
import { PipelineDiagramLab, PredictorLab } from './PipelineWidgets';
import { CMemoryLab } from './CWidgets';
import { DeclaratorLab } from './DeclaratorWidgets';
import { CallStackLab } from './RecursionWidgets';
import { RecursionTreeLab } from './RecursionTreeWidgets';
import { OperationArena } from './StructureWidgets';
import { CircularQueueLab } from './QueueWidgets';
import { AvlLab, TreeLab } from './TreeWidgets';
import { TraversalLab } from './GraphTraversalWidgets';
import { DpLab, GreedyLab, GraphAlgoLab, GrowthLab, SortLab } from './AlgorithmsWidgets';
import { AutomataLab, PushdownLab, TuringLab } from './TheoryWidgets';
import { BankerLab, DiskLab, PageReplaceLab, ProcessLab, RaceLab, SchedulerLab } from './SystemsWidgets';
import { BTreeLab, FdClosureLab, RelationalAlgebraLab, SerializabilityLab } from './DataWidgets';
import { DataflowLab, ParsingLab, TacLab } from './CompilerWidgets';
import { LayerLab, SlidingWindowLab, SubnetLab, TcpLab } from './NetworkWidgets';
import { ChartLab, RcLab } from './AptitudeWidgets';
import { SpanLab } from './LinearAlgebraSpanWidget';
import { ClockBudgetLab } from './ClockBudgetWidgets';
import { LocalityLab } from './LocalityWidgets';
import { GraphBuildLab } from './GraphBuildWidgets';

/**
 * Renders an authored ```widget fence. The fence carries one JSON object with
 * a `kind` and optional variant/config; every widget validates its own spec so
 * malformed optional fields fall back to safe defaults.
 */
export function LessonWidget({ spec }: { spec: WidgetSpec }) {
  switch (spec.kind) {
    case 'logic': return <LogicLab spec={spec} />;
    case 'resolution': return <ResolutionLab spec={spec} />;
    case 'quantifiers': return <QuantifierLab spec={spec} />;
    case 'venn': return <VennLab spec={spec} />;
    case 'relation': return <RelationLab spec={spec} />;
    case 'function': return <FunctionLab spec={spec} />;
    case 'lattice': return <LatticeLab spec={spec} />;
    case 'counting': return <CountingLab spec={spec} />;
    case 'starsbars': return <StarsBarsLab spec={spec} />;
    case 'partition': return <PartitionLab spec={spec} />;
    case 'catalan': return <CatalanLab spec={spec} />;
    case 'recurrence': return <RecurrenceLab spec={spec} />;
    case 'generating': return <GeneratingFunctionLab spec={spec} />;
    case 'graph': return <GraphLab spec={spec} />;
    case 'matching': return <MatchingLab spec={spec} />;
    case 'coloring': return <ColoringLab spec={spec} />;
    case 'planarity': return <PlanarityLab spec={spec} />;
    case 'prufer': return <TreePruferLab spec={spec} />;
    case 'group': return <GroupLab spec={spec} />;
    case 'proofsort': return <ProofSortLab spec={spec} />;
    case 'matrix': return <MatrixMapLab spec={spec} />;
    case 'rref': return <RrefLab spec={spec} />;
    case 'system': return <SystemLab spec={spec} />;
    case 'eigen': return <EigenLab spec={spec} />;
    case 'lu': return <LuLab spec={spec} />;
    case 'markov': return <MarkovLab spec={spec} />;
    case 'svd': return <SvdLab spec={spec} />;
    case 'limit': return <LimitLab spec={spec} />;
    case 'tangent': return <TangentLab spec={spec} />;
    case 'riemann': return <RiemannLab spec={spec} />;
    case 'taylor': return <TaylorLab spec={spec} />;
    case 'mvt': return <MvtLab spec={spec} />;
    case 'dist': return <DistLab spec={spec} />;
    case 'bayes': return <BayesLab spec={spec} />;
    case 'clt': return <CltLab spec={spec} />;
    case 'inference': return <InferenceLab spec={spec} />;
    case 'bases': return <BasesLab spec={spec} />;
    case 'twos': return <TwosLab spec={spec} />;
    case 'ieee': return <IeeeLab spec={spec} />;
    case 'kmaps': return <KMapLab spec={spec} />;
    case 'gates': return <GatesLab spec={spec} />;
    case 'hazard': return <HazardLab spec={spec} />;
    case 'fftiming': return <FlipFlopTimingLab spec={spec} />;
    case 'functiongen': return <FunctionGeneratorLab spec={spec} />;
    case 'fsm': return <FsmLab spec={spec} />;
    case 'addressing': return <AddressingLab spec={spec} />;
    case 'tlb': return <TlbLab spec={spec} />;
    case 'iformat': return <InstructionFormatLab spec={spec} />;
    case 'datapath': return <DatapathLab spec={spec} />;
    case 'cache': return <CacheLab spec={spec} />;
    case 'iotimeline': return <IoRaceLab spec={spec} />;
    case 'irqtimeline': return <InterruptTimelineLab spec={spec} />;
    case 'predictor': return <PredictorLab spec={spec} />;
    case 'pipelinediagram': return <PipelineDiagramLab spec={spec} />;
    case 'cmemory': return <CMemoryLab spec={spec} />;
    case 'declarator': return <DeclaratorLab spec={spec} />;
    case 'callstack': return <CallStackLab spec={spec} />;
    case 'rectree': return <RecursionTreeLab spec={spec} />;
    case 'oparena': return <OperationArena spec={spec} />;
    case 'circular': return <CircularQueueLab spec={spec} />;
    case 'treelab': return <TreeLab spec={spec} />;
    case 'avl': return <AvlLab spec={spec} />;
    case 'traversal': return <TraversalLab spec={spec} />;
    case 'sortlab': return <SortLab spec={spec} />;
    case 'growth': return <GrowthLab spec={spec} />;
    case 'dplab': return <DpLab spec={spec} />;
    case 'greedy': return <GreedyLab spec={spec} />;
    case 'graphalgo': return <GraphAlgoLab spec={spec} />;
    case 'automata': return <AutomataLab spec={spec} />;
    case 'pushdown': return <PushdownLab spec={spec} />;
    case 'turing': return <TuringLab spec={spec} />;
    case 'process': return <ProcessLab spec={spec} />;
    case 'scheduler': return <SchedulerLab spec={spec} />;
    case 'race': return <RaceLab spec={spec} />;
    case 'banker': return <BankerLab spec={spec} />;
    case 'pagereplace': return <PageReplaceLab spec={spec} />;
    case 'disk': return <DiskLab spec={spec} />;
    case 'ra': return <RelationalAlgebraLab spec={spec} />;
    case 'fdclosure': return <FdClosureLab spec={spec} />;
    case 'serialize': return <SerializabilityLab spec={spec} />;
    case 'btree': return <BTreeLab spec={spec} />;
    case 'parsing': return <ParsingLab spec={spec} />;
    case 'tac': return <TacLab spec={spec} />;
    case 'dataflow': return <DataflowLab spec={spec} />;
    case 'layers': return <LayerLab spec={spec} />;
    case 'sliding': return <SlidingWindowLab spec={spec} />;
    case 'subnet': return <SubnetLab spec={spec} />;
    case 'tcp': return <TcpLab spec={spec} />;
    case 'rc': return <RcLab spec={spec} />;
    case 'chart': return <ChartLab spec={spec} />;
    case 'span': return <SpanLab spec={spec} />;
    case 'clockbudget': return <ClockBudgetLab spec={spec} />;
    case 'locality': return <LocalityLab spec={spec} />;
    case 'graphbuild': return <GraphBuildLab spec={spec} />;
    default:
      return (
        <div className="lw lw-unknown" role="note">
          <strong>Interactive unavailable</strong>
          <span>Unknown widget kind “{String(spec.kind)}”.</span>
        </div>
      );
  }
}
