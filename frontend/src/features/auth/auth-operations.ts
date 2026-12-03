import { gql, type TypedDocumentNode } from '@apollo/client';

export type UserProfile = { id: string; fullName: string; email: string };
export type SignInInput = {
  email: string;
  password: string;
  rememberMe: boolean;
};
export type SignUpInput = { fullName: string; email: string; password: string };
export type UpdateProfileInput = Pick<UserProfile, 'fullName'>;

export const SIGN_UP: TypedDocumentNode<
  { signUp: UserProfile },
  { input: SignUpInput }
> = gql`
  mutation SignUp($input: SignUpInput!) {
    signUp(input: $input) {
      id
      fullName
      email
    }
  }
`;

export const SIGN_IN: TypedDocumentNode<
  { signIn: UserProfile },
  { input: SignInInput }
> = gql`
  mutation SignIn($input: SignInInput!) {
    signIn(input: $input) {
      id
      fullName
      email
    }
  }
`;

export const ME: TypedDocumentNode<{ me: UserProfile }> = gql`
  query Me {
    me {
      id
      fullName
      email
    }
  }
`;

export const SIGN_OUT: TypedDocumentNode<{ signOut: boolean }> = gql`
  mutation SignOut {
    signOut
  }
`;

export const UPDATE_PROFILE: TypedDocumentNode<
  { updateProfile: UserProfile },
  { input: UpdateProfileInput }
> = gql`
  mutation UpdateProfile($input: UpdateProfileInput!) {
    updateProfile(input: $input) {
      id
      fullName
      email
    }
  }
`;
