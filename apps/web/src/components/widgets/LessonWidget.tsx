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
    default:
      return (
        <div className="lw lw-unknown" role="note">
          <strong>Interactive unavailable</strong>
          <span>Unknown widget kind “{String(spec.kind)}”.</span>
        </div>
      );
  }
}
