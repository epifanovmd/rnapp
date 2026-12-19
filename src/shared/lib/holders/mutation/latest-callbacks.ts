import { type RefObject } from "react";

import { type IHolderError } from "../holder.types";
import { type IMutationCallbacks } from "./mutation-holder";

/** Колбэки, читающие опции последнего рендера из ref. */
export const latestCallbacks = <TArgs, TData, TError extends IHolderError>(
  ref: RefObject<IMutationCallbacks<TArgs, TData, TError>>,
): Required<IMutationCallbacks<TArgs, TData, TError>> => ({
  optimistic: args => ref.current.optimistic?.(args),
  onSuccess: (data, args) => ref.current.onSuccess?.(data, args),
  onError: (error, args) => ref.current.onError?.(error, args),
  onSettled: (result, args) => ref.current.onSettled?.(result, args),
});
