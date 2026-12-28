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
import { CssLayoutLab, DesignTokensLab, GitGraphLab, HttpCacheLab, HttpLifecycleLab, ShellPipeLab } from './FsCoreWidgets';
import { EventLoopLab, PwaOfflineLab, ReactRenderLab, TsNarrowingLab } from './FsJsReactWidgets';
import { AuthFlowLab, MiddlewarePipeLab, SqlExplainLab, TxIsolationLab } from './FsBackendDataWidgets';
import { DeployPipelineLab, DistributedSimLab, ObservabilityLab, RateLimiterLab } from './FsProdSystemWidgets';
import { AiEngLab, InterviewLab, TestingLab } from './FsDeliveryAiCareerWidgets';
import { DataPipelineLab, LinearAlgLab, ProbOptLab, TensorOpsLab } from './AiMathDataWidgets';
import { BackpropLab, ConvVisionLab, DiffusionLab, MlMetricsLab, TreesEnsembleLab } from './AiMlDlWidgets';
import { AttentionLab, FineTuneLab, RagPipelineLab, SamplingLab, TokenizationLab } from './AiLlmGenAiWidgets';
import { AgentsLoopLab, AiSafetyLab, MlOpsServeLab, RlLab } from './AiProdSafetyWidgets';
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
    /* Fullstack Universe interactive widgets */
    case 'gitgraph': return <GitGraphLab spec={spec} />;
    case 'shellpipe': return <ShellPipeLab spec={spec} />;
    case 'httplifecycle': return <HttpLifecycleLab spec={spec} />;
    case 'httpcache': return <HttpCacheLab spec={spec} />;
    case 'csslayout': return <CssLayoutLab spec={spec} />;
    case 'designtokens': return <DesignTokensLab spec={spec} />;
    case 'eventloop': return <EventLoopLab spec={spec} />;
    case 'tsnarrowing': return <TsNarrowingLab spec={spec} />;
    case 'reactrender': return <ReactRenderLab spec={spec} />;
    case 'pwaoffline': return <PwaOfflineLab spec={spec} />;
    case 'middlewarepipe': return <MiddlewarePipeLab spec={spec} />;
    case 'authflow': return <AuthFlowLab spec={spec} />;
    case 'sqlexplain': return <SqlExplainLab spec={spec} />;
    case 'txisolation': return <TxIsolationLab spec={spec} />;
    case 'deploypipeline': return <DeployPipelineLab spec={spec} />;
    case 'observability': return <ObservabilityLab spec={spec} />;
    case 'ratelimiter': return <RateLimiterLab spec={spec} />;
    case 'distributedsim': return <DistributedSimLab spec={spec} />;
    case 'testinglab': return <TestingLab spec={spec} />;
    case 'aienglab': return <AiEngLab spec={spec} />;
    case 'interviewlab': return <InterviewLab spec={spec} />;
    /* AI/ML Universe interactive widgets */
    case 'tensorops': return <TensorOpsLab spec={spec} />;
    case 'datapipeline': return <DataPipelineLab spec={spec} />;
    case 'linearalg': return <LinearAlgLab spec={spec} />;
    case 'probopt': return <ProbOptLab spec={spec} />;
    case 'mlmetrics': return <MlMetricsLab spec={spec} />;
    case 'treesensemble': return <TreesEnsembleLab spec={spec} />;
    case 'backprop': return <BackpropLab spec={spec} />;
    case 'convvision': return <ConvVisionLab spec={spec} />;
    case 'diffusion': return <DiffusionLab spec={spec} />;
    case 'attention': return <AttentionLab spec={spec} />;
    case 'tokenization': return <TokenizationLab spec={spec} />;
    case 'sampling': return <SamplingLab spec={spec} />;
    case 'ragpipeline': return <RagPipelineLab spec={spec} />;
    case 'finetune': return <FineTuneLab spec={spec} />;
    case 'rllab': return <RlLab spec={spec} />;
    case 'agentsloop': return <AgentsLoopLab spec={spec} />;
    case 'mlopsserve': return <MlOpsServeLab spec={spec} />;
    case 'aisafety': return <AiSafetyLab spec={spec} />;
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

/* ---------------------------------------------------------- widget catalog */

/** Metadata index over every native lab kind above (Phase 3 Tier A): the
 *  zero-XSS composable board source for Agent Spaces. Kinds mirror the
 *  switch cases exactly; labels are humanized for pickers. */
export interface WidgetCatalogEntry { kind: string; label: string };

export const WIDGET_CATALOG: WidgetCatalogEntry[] = [
  { kind: 'logic', label: 'Logic' },
  { kind: 'resolution', label: 'Resolution' },
  { kind: 'quantifiers', label: 'Quantifiers' },
  { kind: 'venn', label: 'Venn' },
  { kind: 'relation', label: 'Relation' },
  { kind: 'function', label: 'Function' },
  { kind: 'lattice', label: 'Lattice' },
  { kind: 'counting', label: 'Counting' },
  { kind: 'starsbars', label: 'Starsbars' },
  { kind: 'partition', label: 'Partition' },
  { kind: 'catalan', label: 'Catalan' },
  { kind: 'recurrence', label: 'Recurrence' },
  { kind: 'generating', label: 'Generating' },
  { kind: 'graph', label: 'Graph' },
  { kind: 'matching', label: 'Matching' },
  { kind: 'coloring', label: 'Coloring' },
  { kind: 'planarity', label: 'Planarity' },
  { kind: 'prufer', label: 'Prufer' },
  { kind: 'group', label: 'Group' },
  { kind: 'proofsort', label: 'Proofsort' },
  { kind: 'matrix', label: 'Matrix' },
  { kind: 'rref', label: 'Rref' },
  { kind: 'system', label: 'System' },
  { kind: 'eigen', label: 'Eigen' },
  { kind: 'lu', label: 'Lu' },
  { kind: 'markov', label: 'Markov' },
  { kind: 'svd', label: 'Svd' },
  { kind: 'limit', label: 'Limit' },
  { kind: 'tangent', label: 'Tangent' },
  { kind: 'riemann', label: 'Riemann' },
  { kind: 'taylor', label: 'Taylor' },
  { kind: 'mvt', label: 'Mvt' },
  { kind: 'dist', label: 'Dist' },
  { kind: 'bayes', label: 'Bayes' },
  { kind: 'clt', label: 'Clt' },
  { kind: 'inference', label: 'Inference' },
  { kind: 'bases', label: 'Bases' },
  { kind: 'twos', label: 'Twos' },
  { kind: 'ieee', label: 'Ieee' },
  { kind: 'kmaps', label: 'Kmaps' },
  { kind: 'gates', label: 'Gates' },
  { kind: 'hazard', label: 'Hazard' },
  { kind: 'fftiming', label: 'Fftiming' },
  { kind: 'functiongen', label: 'Functiongen' },
  { kind: 'fsm', label: 'Fsm' },
  { kind: 'addressing', label: 'Addressing' },
  { kind: 'tlb', label: 'Tlb' },
  { kind: 'iformat', label: 'Iformat' },
  { kind: 'datapath', label: 'Datapath' },
  { kind: 'cache', label: 'Cache' },
  { kind: 'iotimeline', label: 'Iotimeline' },
  { kind: 'irqtimeline', label: 'Irqtimeline' },
  { kind: 'predictor', label: 'Predictor' },
  { kind: 'pipelinediagram', label: 'Pipelinediagram' },
  { kind: 'cmemory', label: 'Cmemory' },
  { kind: 'declarator', label: 'Declarator' },
  { kind: 'callstack', label: 'Callstack' },
  { kind: 'rectree', label: 'Rectree' },
  { kind: 'oparena', label: 'Oparena' },
  { kind: 'circular', label: 'Circular' },
  { kind: 'treelab', label: 'Treelab' },
  { kind: 'avl', label: 'Avl' },
  { kind: 'gitgraph', label: 'Gitgraph' },
  { kind: 'shellpipe', label: 'Shellpipe' },
  { kind: 'httplifecycle', label: 'Httplifecycle' },
  { kind: 'httpcache', label: 'Httpcache' },
  { kind: 'csslayout', label: 'Csslayout' },
  { kind: 'designtokens', label: 'Designtokens' },
  { kind: 'eventloop', label: 'Eventloop' },
  { kind: 'tsnarrowing', label: 'Tsnarrowing' },
  { kind: 'reactrender', label: 'Reactrender' },
  { kind: 'pwaoffline', label: 'Pwaoffline' },
  { kind: 'middlewarepipe', label: 'Middlewarepipe' },
  { kind: 'authflow', label: 'Authflow' },
  { kind: 'sqlexplain', label: 'Sqlexplain' },
  { kind: 'txisolation', label: 'Txisolation' },
  { kind: 'deploypipeline', label: 'Deploypipeline' },
  { kind: 'observability', label: 'Observability' },
  { kind: 'ratelimiter', label: 'Ratelimiter' },
  { kind: 'distributedsim', label: 'Distributedsim' },
  { kind: 'testinglab', label: 'Testinglab' },
  { kind: 'aienglab', label: 'Aienglab' },
  { kind: 'interviewlab', label: 'Interviewlab' },
  { kind: 'tensorops', label: 'Tensorops' },
  { kind: 'datapipeline', label: 'Datapipeline' },
  { kind: 'linearalg', label: 'Linearalg' },
  { kind: 'probopt', label: 'Probopt' },
  { kind: 'mlmetrics', label: 'Mlmetrics' },
  { kind: 'treesensemble', label: 'Treesensemble' },
  { kind: 'backprop', label: 'Backprop' },
  { kind: 'convvision', label: 'Convvision' },
  { kind: 'diffusion', label: 'Diffusion' },
  { kind: 'attention', label: 'Attention' },
  { kind: 'tokenization', label: 'Tokenization' },
  { kind: 'sampling', label: 'Sampling' },
  { kind: 'ragpipeline', label: 'Ragpipeline' },
  { kind: 'finetune', label: 'Finetune' },
  { kind: 'rllab', label: 'Rllab' },
  { kind: 'agentsloop', label: 'Agentsloop' },
  { kind: 'mlopsserve', label: 'Mlopsserve' },
  { kind: 'aisafety', label: 'Aisafety' },
  { kind: 'traversal', label: 'Traversal' },
  { kind: 'sortlab', label: 'Sortlab' },
  { kind: 'growth', label: 'Growth' },
  { kind: 'dplab', label: 'Dplab' },
  { kind: 'greedy', label: 'Greedy' },
  { kind: 'graphalgo', label: 'Graphalgo' },
  { kind: 'automata', label: 'Automata' },
  { kind: 'pushdown', label: 'Pushdown' },
  { kind: 'turing', label: 'Turing' },
  { kind: 'process', label: 'Process' },
  { kind: 'scheduler', label: 'Scheduler' },
  { kind: 'race', label: 'Race' },
  { kind: 'banker', label: 'Banker' },
  { kind: 'pagereplace', label: 'Pagereplace' },
  { kind: 'disk', label: 'Disk' },
  { kind: 'ra', label: 'Ra' },
  { kind: 'fdclosure', label: 'Fdclosure' },
  { kind: 'serialize', label: 'Serialize' },
  { kind: 'btree', label: 'Btree' },
  { kind: 'parsing', label: 'Parsing' },
  { kind: 'tac', label: 'Tac' },
  { kind: 'dataflow', label: 'Dataflow' },
  { kind: 'layers', label: 'Layers' },
  { kind: 'sliding', label: 'Sliding' },
  { kind: 'subnet', label: 'Subnet' },
  { kind: 'tcp', label: 'Tcp' },
  { kind: 'rc', label: 'Rc' },
  { kind: 'chart', label: 'Chart' },
  { kind: 'span', label: 'Span' },
  { kind: 'clockbudget', label: 'Clockbudget' },
  { kind: 'locality', label: 'Locality' },
  { kind: 'graphbuild', label: 'Graphbuild' },
];

export const WIDGET_KINDS: string[] = WIDGET_CATALOG.map((entry) => entry.kind);

export function widgetCatalogEntry(kind: string): WidgetCatalogEntry | undefined {
  return WIDGET_CATALOG.find((entry) => entry.kind === kind);
}
