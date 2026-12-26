/** An ask, as the simple version of the rules knows it. */
export type ModelRule = {
  name: string;
  after: { moment: string; often: number; isInDays: boolean }[];
  /** In milliseconds. */
  every: number | null;
  times: number | null;
  hasWhen: boolean;
  hasAbout: boolean;
  isUrgent: boolean;
};
