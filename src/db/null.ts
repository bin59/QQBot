import type { Config } from '../config';
import type { Logger, LogEntry } from '../logger';
import type { MessageContext, Scene } from '../types';
import type { Database } from '../db';
import { LANES, LANE_TARGET, seasonPointsFor, type GuildWarLane, type GuildWarStatus } from '../guildwar';
import {
  toMysqlTime,
  normalizeQueryTime,
  escapeLike,
  RecordQuery,
  MessageQuery,
  EventQuery,
  LogQuery,
  Paged,
  CheckinRow,
  FavorBotRow,
  FavorPairRow,
  FavorReceivedRow,
  FavorLogRow,
  CountdownRow,
  AchievementRow,
  RaceBetRow,
  WheelLogRow,
  BombRow,
  VoteRow,
  VoteBallotRow,
  PetRow,
  BondRow,
  LoveSaveRow,
  SoupGameRow,
  McResourceRow,
  McResourceInput,
  MessageRow,
  MessageConversationRow,
  MemberRow,
  GroupRow,
  QunMemberRow,
  QunImportResult,
  MemberGroupRow,
  MemberChangeRow,
  MemberGroupProfileRow,
  MemberPickRow,
  MemberNameRow,
  shouldRecordRename,
  MemberNameState,
  renameInScene,
  mentionIds,
  replaceMentions,
  MemberProfileRow,
  MemberActivity,
  MemberCommandStat,
  MemberDetail,
  FISH_EXP_RATE,
  memberExp,
  memberLevel,
  CommandUsageRow,
  McPlatform,
  McBindingRow,
  McPlayerRow,
  McQuotaRow,
  McBindResult,
  GuildRole,
  GuildJoinMode,
  GuildRow,
  GuildMemberRow,
  GuildRequestRow,
  GuildAnnouncementRow,
  GuildSeasonRow,
  GuildWarRow,
  GuildWarPlayerRow,
  GuildWarFlagRow,
  GuildWarEventRow,
  GuildWarStatsRow,
  GuildWarLaneScore,
  GuildWarMission,
  GroupConfigRow,
  ScheduleRow,
  ScheduleFilter,
  ScheduleOverview,
  ActivityStatus,
  ActivitySignupStatus,
  ActivityRow,
  ActivityTemplateRow,
  GreetingImageRow,
  GreetingKind,
  historyMediaType,
  HistoryImageAttachment,
  ActivitySignupRow,
  ActivityStats,
  GameStatsRow,
  GachaLogRow,
  GachaStats,
  GachaMemberStats,
  FeedRow,
  normalizeCommandName,
  parseCommandAliases,
  CustomCommandRow,
  AiSessionRow,
  AiLogRow,
  AiLogQuery,
  ModSettingRow,
  ViolationRow,
  MuteRow,
  EventRow,
  SendTargetRow,
  normalizeMcPlatform,
  normalizeMcUuid
} from './types';

// NullDatabase：db 未启用时的空实现（方法名与签名与 Database 一致，行为均为空 / 默认值）。
export class NullDatabase {
  readonly persistent = false;
  async init(): Promise<number> { return 0; }
  unifiedCheckinSql(): string { return ''; }
  async getCheckin(): Promise<CheckinRow | null> { return null; }
  async getCheckins(): Promise<CheckinRow[]> { return []; }
  async countCheckins(): Promise<number> { return 0; }
  async spendCheckinPoints(): Promise<boolean> { return false; }
  async getUnifiedPoints(): Promise<{ points: number; fishPoints: number; entries: Array<{ key: string; points: number }> }> {
    return { points: 0, fishPoints: 0, entries: [] };
  }
  async getUnifiedCheckin(): Promise<CheckinRow | null> { return null; }
  async listUnifiedPointAccounts(): Promise<Array<{ openid: string; name: string; points: number; fishPoints: number; entries: Array<{ key: string; points: number }> }>> {
    return [];
  }
  async listUnifiedCheckins(): Promise<CheckinRow[]> { return []; }
  async countUnifiedCheckins(): Promise<number> { return 0; }
  async spendUnifiedPoints(): Promise<boolean> { return false; }
  async spendTotalPoints(): Promise<boolean> { return false; }
  async addCheckinPoints(): Promise<number> { return 0; }
  async checkin(): Promise<string> { return '数据库未启用'; }
  async resetCheckins(): Promise<void> {}
  async auditCheckinGaps(): Promise<{ rows: Array<{ key: string; name: string; points: number; spentPoints: number; fishPoints: number; gap: number }>; totalGap: number; totals: { points: number; spentPoints: number; fishPoints: number; earnedPoints: number } }> {
    return { rows: [], totalGap: 0, totals: { points: 0, spentPoints: 0, fishPoints: 0, earnedPoints: 0 } };
  }
  async repairCheckinGaps(): Promise<{ repaired: Array<{ key: string; name: string; points: number; spentPoints: number; fishPoints: number; gap: number }>; totalGap: number }> {
    return { repaired: [], totalGap: 0 };
  }
  async getBotFavor(): Promise<FavorBotRow | null> { return null; }
  async addBotFavor(): Promise<{ added: number; score: number; todayScore: number }> {
    return { added: 0, score: 0, todayScore: 0 };
  }
  async getBotFavorLimit(): Promise<{ hourTotal: number; sinceReasonSec: number | null }> {
    return { hourTotal: 0, sinceReasonSec: null };
  }
  async getLastFavorGiftAgo(): Promise<number | null> { return null; }
  async listBotFavors(): Promise<FavorBotRow[]> { return []; }
  async countBotFavors(): Promise<number> { return 0; }
  async getFavorPair(): Promise<FavorPairRow | null> { return null; }
  async addFavorPair(): Promise<{ added: number; score: number; totalGiven: number; lastDate: string }> {
    return { added: 0, score: 0, totalGiven: 0, lastDate: '' };
  }
  async countUserFavorGifts(): Promise<number> { return 0; }
  async insertFavorLog(): Promise<void> {}
  async queryFavorLogs(): Promise<Paged<FavorLogRow>> { return { rows: [], total: 0 }; }
  async listFavorPairs(): Promise<FavorPairRow[]> { return []; }
  async countFavorPairs(): Promise<number> { return 0; }
  async listFavorReceived(): Promise<FavorReceivedRow[]> { return []; }
  async countFavorReceived(): Promise<number> { return 0; }
  async getFavorReceivedOf(): Promise<{ received: number; givers: number }> { return { received: 0, givers: 0 }; }
  async favorStats(): Promise<{
    botUsers: number; botScore: number; pairCount: number; pairScore: number; todayCount: number; totalLogs: number;
  }> {
    return { botUsers: 0, botScore: 0, pairCount: 0, pairScore: 0, todayCount: 0, totalLogs: 0 };
  }
  async listAchievements(): Promise<AchievementRow[]> { return []; }
  async unlockAchievement(): Promise<boolean> { return false; }
  async countRaceWins(): Promise<number> { return 0; }
  async countWheelSpins(): Promise<number> { return 0; }
  async countWheelToday(): Promise<number> { return 0; }
  async insertWheelLog(): Promise<void> {}
  async getRaceBetOf(): Promise<RaceBetRow | null> { return null; }
  async addRaceBet(): Promise<number> { return 0; }
  async listRaceBets(): Promise<RaceBetRow[]> { return []; }
  async listUnsettledRaceBets(): Promise<RaceBetRow[]> { return []; }
  async settleRaceBet(): Promise<void> {}
  async getBomb(): Promise<BombRow | null> { return null; }
  async saveBomb(): Promise<void> {}
  async updateBombRange(): Promise<void> {}
  async closeBomb(): Promise<void> {}
  async createVote(): Promise<number> { return 0; }
  async getVote(): Promise<VoteRow | null> { return null; }
  async listVotes(): Promise<VoteRow[]> { return []; }
  async castVote(): Promise<void> {}
  async listBallots(): Promise<VoteBallotRow[]> { return []; }
  async closeVote(): Promise<void> {}
  async getPet(): Promise<PetRow | null> { return null; }
  async ensurePet(): Promise<PetRow> {
    return { groupOpenid: '', name: '', exp: 0, feeds: 0, lastFedBy: '', lastFedAt: null, createdAt: '' };
  }
  async feedPet(): Promise<PetRow> {
    return { groupOpenid: '', name: '', exp: 0, feeds: 0, lastFedBy: '', lastFedAt: null, createdAt: '' };
  }
  async renamePet(): Promise<void> {}
  async getPetFeedAgo(): Promise<number | null> { return null; }
  async getBondBetween(): Promise<BondRow | null> { return null; }
  async listBondsOf(): Promise<BondRow[]> { return []; }
  async getLoveSave(): Promise<LoveSaveRow | null> { return null; }
  async listLoveSaves(): Promise<LoveSaveRow[]> { return []; }
  async saveLoveSave(): Promise<boolean> { return false; }
  async deleteLoveSave(): Promise<number> { return 0; }
  async getSoupGame(): Promise<SoupGameRow | null> { return null; }
  async getActiveSoup(): Promise<SoupGameRow | null> { return null; }
  async startSoupGame(): Promise<number> { return 0; }
  async bumpSoupProgress(): Promise<void> {}
  async finishSoupGame(): Promise<void> {}
  async listRecentSoupIds(): Promise<number[]> { return []; }
  async querySoupGames(): Promise<Paged<SoupGameRow>> { return { rows: [], total: 0 }; }
  async soupStats(): Promise<{ total: number; playing: number; solved: number; revealed: number; todayTotal: number; todaySolved: number }> {
    return { total: 0, playing: 0, solved: 0, revealed: 0, todayTotal: 0, todaySolved: 0 };
  }
  async funOverviewStats(): Promise<{
    unlocked: number; achievers: number; raceBetsToday: number; raceStakeToday: number; raceUnsettledToday: number;
    raceWonToday: number; wheelToday: number; wheelTotal: number; openVotes: number; totalVotes: number;
    ballots: number; pets: number; bonds: number; activeBombs: number;
  }> {
    return {
      unlocked: 0, achievers: 0, raceBetsToday: 0, raceStakeToday: 0, raceUnsettledToday: 0, raceWonToday: 0,
      wheelToday: 0, wheelTotal: 0, openVotes: 0, totalVotes: 0, ballots: 0, pets: 0, bonds: 0, activeBombs: 0,
    };
  }
  async achievementUnlockCounts(): Promise<Array<{ code: string; count: number }>> { return []; }
  async listWheelLogs(): Promise<Array<{ id: number; openid: string; name: string; prize: string; delta: number; day: string; createdAt: string }>> { return []; }
  async listRecentVotes(): Promise<VoteRow[]> { return []; }
  async listAllPets(): Promise<PetRow[]> { return []; }
  async listRecentBonds(): Promise<BondRow[]> { return []; }
  async listActiveBombs(): Promise<BombRow[]> { return []; }
  async createBond(): Promise<boolean> { return false; }
  async removeBond(): Promise<number> { return 0; }
  async weekReportStats(): Promise<{
    total: number; chars: number;
    hours: Array<{ hour: number; count: number }>;
    days: Array<{ day: string; count: number }>;
    commands: Array<{ command: string; count: number }>;
  }> {
    return { total: 0, chars: 0, hours: [], days: [], commands: [] };
  }
  async getCountdowns(): Promise<CountdownRow[]> { return []; }
  async addCountdown(): Promise<void> {}
  async deleteCountdown(): Promise<number> { return 0; }
  async resetCountdowns(): Promise<void> {}
  async insertLog(): Promise<void> {}
  async getLogs(): Promise<LogEntry[]> { return []; }
  async queryLogs(): Promise<Paged<LogEntry>> { return { rows: [], total: 0 }; }
  async clearLogs(): Promise<void> {}
  async insertMessage(): Promise<void> {}
  async insertServerMessage(): Promise<void> {}
  async getMessageAttachments(): Promise<string> { return ''; }
  async updateMessageAttachments(): Promise<void> {}
  async upsertMember(): Promise<void> {}
  async getMemberAvatar(): Promise<string> { return ''; }
  async setMemberAvatar(): Promise<boolean> { return false; }
  async saveMemberAvatars(): Promise<number> { return 0; }
  async recordCommand(): Promise<void> {}
  async getMessages(): Promise<MessageRow[]> { return []; }
  async queryMessages(): Promise<Paged<MessageRow>> { return { rows: [], total: 0 }; }
  async listMessageConversations(): Promise<MessageConversationRow[]> { return []; }
  async searchMessages(): Promise<MessageRow[]> { return []; }
  async getMessageRetentionDays(): Promise<number> { return 7; }
  async saveMessageRetentionDays(): Promise<number> { return 7; }
  async pruneMessageAttachments(): Promise<{ scanned: number; cleared: number; retentionDays: number }> {
    return { scanned: 0, cleared: 0, retentionDays: 7 };
  }
  async getMembers(): Promise<MemberRow[]> { return []; }
  async searchMemberPicks(): Promise<MemberPickRow[]> { return []; }
  async countMemberPicks(): Promise<number> { return 0; }
  async ensureMembers(): Promise<number> { return 0; }
  async getLatestGroupOpenid(): Promise<string> { return ''; }
  async getGroups(): Promise<GroupRow[]> { return []; }
  async saveGroupName(): Promise<void> {}
  async getMemberGroups(): Promise<MemberGroupRow[]> { return []; }
  async getMemberStatusStats(): Promise<{ total: number; active: number; left: number; kicked: number; c2cOnly: number }> {
    return { total: 0, active: 0, left: 0, kicked: 0, c2cOnly: 0 };
  }
  async markMemberJoined(): Promise<void> {}
  async markMemberLeft(): Promise<boolean> { return false; }
  async markMissingMembers(): Promise<number> { return 0; }
  async markMissingQunUins(): Promise<{ left: number; skipped: string }> { return { left: 0, skipped: '' }; }
  async repairGroupMemberProfiles(): Promise<{ groupOpenid: string; rejoined: number; qqBackfilled: number; placeholdersMerged: number; samples: string[] }> {
    return { groupOpenid: '', rejoined: 0, qqBackfilled: 0, placeholdersMerged: 0, samples: [] };
  }
  async markMembersKicked(): Promise<number> { return 0; }
  async recordMemberChange(): Promise<boolean> { return false; }
  async recordMemberChanges(): Promise<number> { return 0; }
  async getMemberChanges(): Promise<MemberChangeRow[]> { return []; }
  async listGroupMemberProfiles(): Promise<MemberGroupProfileRow[]> { return []; }
  async importQunMembers(input: {
    groupOpenid: string;
    groupCode?: string;
    rows: QunMemberRow[];
    dryRun?: boolean;
    markLeft?: boolean;
  }): Promise<QunImportResult> {
    return {
      groupOpenid: input.groupOpenid,
      groupCode: input.groupCode ?? '',
      fetched: (input.rows ?? []).length,
      added: 0, updated: 0, claimed: 0, rejoined: 0, left: 0,
      samples: [], dryRun: !!input.dryRun,
    };
  }
  async setGroupCode(): Promise<void> {}
  async getMember(): Promise<MemberRow | null> { return null; }
  async saveMemberProfile(openid: string, scene: string): Promise<MemberProfileRow> {
    return { openid, scene, note: '', tagsJson: '[]', favorite: false, updatedAt: '' };
  }
  async getMemberMessages(): Promise<MessageRow[]> { return []; }
  async getMemberNames(): Promise<MemberNameRow[]> { return []; }
  async getMemberDetail(openid: string, scene = ''): Promise<MemberDetail> {
    return {
      member: null,
      profile: { openid, scene, note: '', tagsJson: '[]', favorite: false, updatedAt: '' },
      level: 1, levelName: '潜水', exp: 0, expCurrent: 0, expNext: 10,
      activity: [], weekMessages: 0, monthMessages: 0, activeDays: 0,
      checkin: null, checkinRank: 0, commands: [], bindings: [], violations: [], events: [],
      gameStats: {}, recentMessages: [], nameHistory: [], groups: [], changes: [],
    };
  }
  async getCommandUsage(): Promise<CommandUsageRow[]> { return []; }
  async getMcQuota(qqOpenid: string): Promise<McQuotaRow> {
    return { qqOpenid, javaLimit: 1, bedrockLimit: 1, note: '', updatedAt: '' };
  }
  async getMcQuotas(): Promise<McQuotaRow[]> { return []; }
  async setMcQuota(): Promise<void> {}
  async getMcBindings(): Promise<McBindingRow[]> { return []; }
  async getMcBindingByPlayer(): Promise<McBindingRow | null> { return null; }
  async addMcBinding(): Promise<McBindResult> { return { ok: false, message: '数据库未启用' }; }
  async removeMcBinding(): Promise<number> { return 0; }
  async removeMcBindingById(): Promise<number> { return 0; }
  async updateMcBindingUuid(): Promise<number> { return 0; }
  async recordMcPlayer(): Promise<void> {}
  async bindMcPlayerOwner(): Promise<void> {}
  async getMcPlayers(): Promise<McPlayerRow[]> { return []; }
  async getGroupConfig(): Promise<GroupConfigRow | null> { return null; }
  async setGroupConfig(): Promise<GroupConfigRow> {
    return {
      groupOpenid: '', welcomeEnabled: true, welcomeText: '', note: '',
      chatEnabled: null, updatedAt: '',
    };
  }
  async getSendTargets(): Promise<SendTargetRow[]> { return []; }
  async saveSendTarget(scene: Scene, openid: string, label = ''): Promise<SendTargetRow> {
    return { id: 0, scene, openid, label, useCount: 0, lastUsedAt: '', createdAt: '' };
  }
  async deleteSendTarget(): Promise<number> { return 0; }
  async touchSendTarget(): Promise<void> {}
  async insertEvent(): Promise<void> {}
  async getEvents(): Promise<EventRow[]> { return []; }
  async queryEvents(): Promise<Paged<EventRow>> { return { rows: [], total: 0 }; }
  async getCustomCommands(): Promise<CustomCommandRow[]> { return []; }
  async getCustomCommandList(): Promise<CustomCommandRow[]> { return []; }
  async addCustomCommand(
    name: string, reply: string, scope: 'all' | 'group', groupOpenid: string, aliases: string[] = [],
  ): Promise<CustomCommandRow> {
    return { id: 0, name, aliases, reply, scope, groupOpenid, enabled: true, hitCount: 0, createdAt: '' };
  }
  async updateCustomCommand(): Promise<number> { return 0; }
  async setCustomCommandEnabled(): Promise<number> { return 0; }
  async hitCustomCommand(): Promise<void> {}
  async deleteCustomCommand(): Promise<number> { return 0; }
  async getAiHistory(): Promise<AiSessionRow | null> { return null; }
  async setAiHistory(): Promise<void> {}
  async clearAiHistory(): Promise<void> {}
  async insertAiLog(): Promise<number> { return 0; }
  async queryAiLogs(): Promise<Paged<AiLogRow>> { return { total: 0, rows: [] }; }
  async getAiLogs(): Promise<AiLogRow[]> { return []; }
  async clearAiLogs(): Promise<number> { return 0; }
  async getModSetting(groupOpenid: string): Promise<ModSettingRow> {
    return {
      groupOpenid, enabled: true, rateLimit: 20, repeatLimit: 5,
      action: 'warn', muteSeconds: 60, blacklistJson: '[]', updatedAt: '',
    };
  }
  async setModSetting(): Promise<void> {}
  async insertViolation(): Promise<void> {}
  async getViolations(): Promise<ViolationRow[]> { return []; }
  async insertMute(): Promise<void> {}
  async getActiveMutes(): Promise<MuteRow[]> { return []; }
  async getActiveMuteOf(): Promise<MuteRow | null> { return null; }
  async revokeMutes(): Promise<number> { return 0; }
  async getMuteHistory(): Promise<MuteRow[]> { return []; }
  async getMemberGroup(): Promise<string> { return ''; }
  async findMembersByName(): Promise<Array<{ openid: string; name: string; scene: string }>> { return []; }
  async getSchedules(): Promise<ScheduleRow[]> { return []; }
  async getDueSchedules(): Promise<ScheduleRow[]> { return []; }
  async addSchedule(input: Omit<ScheduleRow, 'id' | 'lastRun' | 'createdAt'>): Promise<ScheduleRow> {
    return { ...input, id: 0, lastRun: '', createdAt: '' };
  }
  async updateScheduleRun(): Promise<void> {}
  async updateScheduleContent(): Promise<number> { return 0; }
  async setScheduleEnabled(): Promise<number> { return 0; }
  async deleteSchedule(): Promise<number> { return 0; }
  async listSchedules(): Promise<ScheduleRow[]> { return []; }
  async countSchedules(): Promise<number> { return 0; }
  async getSchedule(): Promise<ScheduleRow | null> { return null; }
  async updateSchedule(): Promise<number> { return 0; }
  async scheduleOverview(): Promise<ScheduleOverview> {
    return {
      total: 0, enabled: 0, disabled: 0, atCount: 0, dailyCount: 0, everyCount: 0, soon: 0, nextAt: '',
    };
  }
  async createActivity(): Promise<ActivityRow> {
    throw new Error('数据库没启用，活动功能用不了');
  }
  async getActivity(): Promise<ActivityRow | null> { return null; }
  async getGroupActivity(): Promise<ActivityRow | null> { return null; }
  async listActivities(): Promise<ActivityRow[]> { return []; }
  async getLatestActivity(): Promise<ActivityRow | null> { return null; }
  async updateActivity(): Promise<number> { return 0; }
  async bumpActivityNotify(): Promise<void> {}
  async deleteActivity(): Promise<number> { return 0; }
  async tickActivities(): Promise<{ closed: number; started: number; finished: number }> {
    return { closed: 0, started: 0, finished: 0 };
  }
  async getActivitySignup(): Promise<ActivitySignupRow | null> { return null; }
  async listActivitySignups(): Promise<ActivitySignupRow[]> { return []; }
  async countActivitySignups(): Promise<Record<ActivitySignupStatus, number>> {
    return { signed: 0, waitlist: 0, present: 0, absent: 0, canceled: 0 };
  }
  async signupActivity(): Promise<{ ok: boolean; message: string }> {
    return { ok: false, message: '数据库没启用，活动功能用不了' };
  }
  async cancelActivitySignup(): Promise<{ ok: boolean; promoted?: { openid: string; name: string } }> {
    return { ok: false };
  }
  async setActivitySignupStatus(): Promise<number> { return 0; }
  async setActivitySignupOptions(): Promise<number> { return 0; }
  async activityStats(activity: ActivityRow): Promise<ActivityStats> {
    return { activity, signed: 0, waitlist: 0, present: 0, absent: 0, canceled: 0, rate: 0 };
  }
  async listActivityStats(): Promise<ActivityStats[]> { return []; }
  async listAllActivities(): Promise<ActivityRow[]> { return []; }
  async countAllActivities(): Promise<number> { return 0; }
  async activityOverview(): Promise<{
    open: number; closed: number; ongoing: number; finished: number; canceled: number;
    signups: number; present: number; rate: number;
  }> {
    return { open: 0, closed: 0, ongoing: 0, finished: 0, canceled: 0, signups: 0, present: 0, rate: 0 };
  }
  async saveActivityTemplate(): Promise<ActivityTemplateRow> {
    throw new Error('数据库没启用，活动模板用不了');
  }
  async listActivityTemplates(): Promise<ActivityTemplateRow[]> { return []; }
  async getActivityTemplate(): Promise<ActivityTemplateRow | null> { return null; }
  async deleteActivityTemplate(): Promise<number> { return 0; }
  async bumpActivityTemplateUse(): Promise<void> {}
  async getGameData(): Promise<GameStatsRow | null> { return null; }
  async setGameData(): Promise<void> {}
  async insertGachaLog(): Promise<void> {}
  async getGachaLogs(): Promise<GachaLogRow[]> { return []; }
  async getGachaStats(): Promise<GachaStats> {
    return { total: 0, users: 0, byRarity: {}, byCard: [], top: [] };
  }
  async getGachaMemberStats(): Promise<GachaMemberStats> {
    return { total: 0, byRarity: {}, byCard: [] };
  }
  async getFeeds(): Promise<FeedRow[]> { return []; }
  async addFeed(scene: Scene, openid: string, url: string, keyword: string): Promise<FeedRow> {
    return { id: 0, scene, openid, url, keyword, lastGuid: '', enabled: true, createdAt: '' };
  }
  async updateFeedGuid(): Promise<void> {}
  async deleteFeed(): Promise<number> { return 0; }
  async getSetting(): Promise<{ value: string; updatedAt: string } | null> { return null; }
  async getGuildByName(): Promise<GuildRow | null> { return null; }
  async getGuildById(): Promise<GuildRow | null> { return null; }
  async getGuildOfMember(): Promise<{ guild: GuildRow; member: GuildMemberRow } | null> { return null; }
  async getGuildMember(): Promise<GuildMemberRow | null> { return null; }
  async createGuild(): Promise<{ ok: boolean; message: string; guild?: GuildRow }> {
    return { ok: false, message: '数据库没启用，公会系统用不了' };
  }
  async addGuildMember(): Promise<{ ok: boolean; message: string }> { return { ok: false, message: '数据库没启用' }; }
  async removeGuildMember(): Promise<number> { return 0; }
  async listGuildMembers(): Promise<GuildMemberRow[]> { return []; }
  async listGuilds(): Promise<GuildRow[]> { return []; }
  async countGuilds(): Promise<number> { return 0; }
  async updateGuildSettings(): Promise<void> {}
  async renameGuild(): Promise<{ ok: boolean; message: string }> {
    return { ok: false, message: '数据库没启用' };
  }
  async transferGuild(): Promise<void> {}
  async setGuildRole(): Promise<number> { return 0; }
  async countGuildVices(): Promise<number> { return 0; }
  async deleteGuild(): Promise<void> {}
  async addGuildAnnouncement(): Promise<number> { return 0; }
  async listGuildAnnouncements(): Promise<GuildAnnouncementRow[]> { return []; }
  async countGuildAnnouncements(): Promise<number> { return 0; }
  async countGuildAnnouncementsByGuild(): Promise<Map<number, number>> { return new Map(); }
  async getGuildOwnerNames(): Promise<Map<string, string>> { return new Map(); }
  async addGuildRequest(): Promise<{ ok: boolean; message: string }> { return { ok: false, message: '数据库没启用' }; }
  async listGuildRequests(): Promise<GuildRequestRow[]> { return []; }
  async countGuildRequests(): Promise<number> { return 0; }
  async countGuildRequestsByGuild(): Promise<Map<number, number>> { return new Map(); }
  async removeGuildRequest(): Promise<number> { return 0; }
  async addGuildDonation(): Promise<number> { return 0; }
  async addGuildChatPoints(): Promise<number> { return 0; }
  async getGuildPlayerNames(): Promise<Map<string, string>> { return new Map(); }
  async getActiveGuildSeason(): Promise<GuildSeasonRow | null> { return null; }
  async ensureGuildSeason(): Promise<GuildSeasonRow> {
    return { id: 0, seq: 0, name: '', status: 'ended', startsAt: '', endsAt: '', createdAt: '' };
  }
  async startGuildSeason(): Promise<GuildSeasonRow> {
    return { id: 0, seq: 0, name: '', status: 'ended', startsAt: '', endsAt: '', createdAt: '' };
  }
  async listGuildSeasons(): Promise<GuildSeasonRow[]> { return []; }
  async getGuildWar(): Promise<GuildWarRow | null> { return null; }
  async getActiveGuildWar(): Promise<GuildWarRow | null> { return null; }
  async openGuildWar(): Promise<{ ok: boolean; message: string; war?: GuildWarRow }> {
    return { ok: false, message: '数据库没启用，公会战用不了' };
  }
  async addGuildWarEvent(): Promise<void> {}
  async signupGuildWar(): Promise<{ ok: boolean; message: string; starter?: boolean; lane?: GuildWarLane }> {
    return { ok: false, message: '数据库没启用' };
  }
  async cancelGuildWarSignup(): Promise<boolean> { return false; }
  async setGuildWarLane(): Promise<boolean> { return false; }
  async getGuildWarPlayer(): Promise<GuildWarPlayerRow | null> { return null; }
  async listGuildWarPlayers(): Promise<GuildWarPlayerRow[]> { return []; }
  async getGuildWarLaneScores(): Promise<Array<{ guildId: number; lane: GuildWarLane; score: number }>> { return []; }
  async getGuildWarFlags(): Promise<GuildWarFlagRow[]> { return []; }
  async countGuildWarEvents(): Promise<number> { return 0; }
  async listGuildWarEvents(): Promise<GuildWarEventRow[]> { return []; }
  async listGuildWarHistory(): Promise<GuildWarRow[]> { return []; }
  async getGuildWarStats(guildId = 0, seasonId = 0): Promise<GuildWarStatsRow> {
    return {
      guildId, seasonId, guildName: '', played: 0, wins: 0, losses: 0, draws: 0, points: 0,
      streak: 0, bestStreak: 0, flagsFor: 0, flagsAgainst: 0, scoreFor: 0, scoreAgainst: 0,
      mvpCount: 0, updatedAt: '',
    };
  }
  async listGuildWarStats(): Promise<GuildWarStatsRow[]> { return []; }
  async getGuildWarRank(): Promise<number> { return 1; }
  async countGuildWars(): Promise<number> { return 0; }
  async countLiveGuildWars(): Promise<number> { return 0; }
  async addGuildWarScore(): Promise<{
    ok: boolean; message: string; points: number; lane: GuildWarLane; flagged: GuildWarLane[]; ended: boolean;
  }> {
    return { ok: false, message: '数据库没启用', points: 0, lane: 'center', flagged: [], ended: false };
  }
  async settleGuildWar(): Promise<GuildWarRow | null> { return null; }
  async tickGuildWars(): Promise<{ locked: number; matched: number; settled: number; canceled: number }> {
    return { locked: 0, matched: 0, settled: 0, canceled: 0 };
  }
  async forceMatchGuildWars(): Promise<{ locked: number; matched: number; settled: number; canceled: number }> {
    return { locked: 0, matched: 0, settled: 0, canceled: 0 };
  }
  async challengeGuildWar(): Promise<{ ok: boolean; message: string; war?: GuildWarRow }> {
    return { ok: false, message: '数据库没启用' };
  }
  async rejectGuildWarChallenge(): Promise<boolean> { return false; }
  async addGuildWarChatScores(): Promise<number> { return 0; }
  async addGuildWarDonation(): Promise<{ points: number; lane: GuildWarLane; ended: boolean }> {
    return { points: 0, lane: 'center', ended: false };
  }
  async getGuildWarDaily(): Promise<{ starter: boolean; tasks: GuildWarMission[] }> {
    return { starter: false, tasks: [] };
  }
  async claimGuildWarMission(): Promise<{ ok: boolean; message: string; reward: number }> {
    return { ok: false, message: '数据库没启用', reward: 0 };
  }
  async saveSetting(): Promise<string> { return ''; }

  async addGreetingImage(): Promise<GreetingImageRow> {
    return {
      id: 0, kind: 'both', path: '', mediaType: 'image', name: '', expiresAt: '', width: 0, height: 0, bytes: 0,
      enabled: 1, useCount: 0, lastUsedAt: '', createdBy: '', createdAt: '',
    };
  }
  async addGreetingImages(): Promise<number> { return 0; }
  async getGreetingImageByPath(): Promise<GreetingImageRow | null> { return null; }
  async getGreetingImageById(): Promise<GreetingImageRow | null> { return null; }
  async listHistoryImageAttachments(): Promise<HistoryImageAttachment[]> { return []; }
  async updateGreetingImageFile(): Promise<number> { return 0; }
  async listGreetingImages(): Promise<GreetingImageRow[]> { return []; }
  async countGreetingImages(): Promise<number> { return 0; }
  async greetingMediaSummary(): Promise<{ mediaCounts: Record<string, number>; totalBytes: number; oversizedCount: number }> {
    return { mediaCounts: { image: 0, video: 0, audio: 0, file: 0 }, totalBytes: 0, oversizedCount: 0 };
  }
  async getMediaRetention(): Promise<{ maxRows: number; maxDays: number }> { return { maxRows: 5000, maxDays: 7 }; }
  async saveMediaRetention(): Promise<{ maxRows: number; maxDays: number }> { return { maxRows: 5000, maxDays: 7 }; }
  async pruneMediaLinks(): Promise<{ deleted: number; expired: number; remaining: number; maxRows: number; maxDays: number }> {
    return { deleted: 0, expired: 0, remaining: 0, maxRows: 5000, maxDays: 7 };
  }
  async getGreetingImageByName(): Promise<GreetingImageRow | null> { return null; }
  async getGalleryAutoPrune(): Promise<{ enabled: boolean; intervalMin: number; lastAt: string; lastDeleted: number }> {
    return { enabled: true, intervalMin: 30, lastAt: '', lastDeleted: 0 };
  }
  async saveGalleryAutoPrune(): Promise<{ enabled: boolean; intervalMin: number; lastAt: string; lastDeleted: number }> {
    return { enabled: true, intervalMin: 30, lastAt: '', lastDeleted: 0 };
  }
  async deleteGreetingImage(): Promise<GreetingImageRow | null> { return null; }
  async setGreetingImageEnabled(): Promise<number> { return 0; }
  async setGreetingImageKind(): Promise<number> { return 0; }
  async resetGreetingUsage(): Promise<number> { return 0; }
  async pickGreetingImage(): Promise<GreetingImageRow | null> { return null; }
  async greetingImageStats(): Promise<{
    total: number; enabled: number; morning: number; night: number; both: number; used: number;
  }> {
    return { total: 0, enabled: 0, morning: 0, night: 0, both: 0, used: 0 };
  }
  async counts(_only?: string[]): Promise<Record<string, number>> { return {}; }
  // ---- MC工具与资源 · 资源导航（数据库没启用时只有空列表） ----
  async listMcResources(): Promise<McResourceRow[]> { return []; }
  async getMcResource(): Promise<McResourceRow | null> { return null; }
  async addMcResource(): Promise<McResourceRow> { throw new Error('数据库没启用，资源导航用不了'); }
  async updateMcResource(): Promise<number> { return 0; }
  async deleteMcResource(): Promise<number> { return 0; }
  async setMcResourceEnabled(): Promise<number> { return 0; }
  async countMcResources(): Promise<number> { return 0; }
  async seedMcResourcesOnce(): Promise<number> { return 0; }
  // ---- 服务器 · 兑换南瓜币（数据库没启用时只有空列表） ----
  async getPumpkinExchangeConfig(): Promise<{
    enabled: boolean; rate: number; serverId: string; minPoints: number;
    dailyEnabled: boolean; dailyTime: string; intervalEnabled: boolean; intervalMin: number;
    groupId: string; pushEnabled: boolean; pushGroups: string[];
    lastAt: string; lastSummary: string;
  }> {
    return {
      enabled: true, rate: 2, serverId: '', minPoints: 1,
      dailyEnabled: false, dailyTime: '20:00', intervalEnabled: false, intervalMin: 60,
      groupId: '', pushEnabled: true, pushGroups: [],
      lastAt: '', lastSummary: '',
    };
  }
  async savePumpkinExchangeConfig(input: Record<string, unknown>): Promise<{
    enabled: boolean; rate: number; serverId: string; minPoints: number;
    dailyEnabled: boolean; dailyTime: string; intervalEnabled: boolean; intervalMin: number;
    groupId: string; pushEnabled: boolean; pushGroups: string[];
    lastAt: string; lastSummary: string;
  }> {
    return {
      enabled: input.enabled !== false, rate: Number(input.rate) || 2, serverId: String(input.serverId ?? ''),
      minPoints: Number(input.minPoints) || 1,
      dailyEnabled: input.dailyEnabled === true, dailyTime: String(input.dailyTime ?? '20:00'),
      intervalEnabled: input.intervalEnabled === true, intervalMin: Number(input.intervalMin) || 60,
      groupId: String(input.groupId ?? ''),
      pushEnabled: input.pushEnabled !== false,
      pushGroups: Array.isArray(input.pushGroups) ? input.pushGroups.map((item) => String(item ?? '')).filter(Boolean) : [],
      lastAt: '', lastSummary: '',
    };
  }
  async listPumpkinGroupBindings(): Promise<import('./pumpkin').PumpkinBoundMemberRow[]> { return []; }
  async listPumpkinExchanges(): Promise<Array<Record<string, unknown>>> { return []; }
  async countPumpkinExchanges(): Promise<number> { return 0; }
  async addPumpkinExchange(): Promise<number> { return 0; }
  async close(): Promise<void> {}
}

