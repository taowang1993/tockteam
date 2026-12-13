// The proof CLI imports every scene before rejecting invalid flags. A cold start
// on the Intel Mac runner can exceed five seconds under parallel test load.
export const proofCliOptions = { encoding: 'utf8', timeout: 20_000 } as const
