import {
  ApiResponseError,
  handleApiError,
  handleJsonResponse,
} from "../../utilities.ts";

import User from "../../models/User.ts";

/**
 * RedditApi: support for reddit platform.
 */

export default class RedditApi {
  API_VERSION = "v1";

  user: User;

  constructor(user: User) {
    this.user = user;
  }

  /**
   * Do a GET request on the api.
   * @param endpoint - the path to call
   * @param query - query string as object
   */

  public async get(
    endpoint: string,
    query: { [key: string]: string } = {},
  ): Promise<object> {
    const url = new URL("https://oauth.reddit.com");
    url.pathname = "api/" + this.API_VERSION + "/" + endpoint;
    url.search = new URLSearchParams(query).toString();

    const accessToken = this.user.data.get("auth", "REDDIT_ACCESS_TOKEN");

    this.user.log.trace("GET", url.href);
    return await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: "Bearer " + accessToken,
        "User-Agent": this.user.data.get("app", "OAUTH_USERAGENT"),
      },
    })
      .then((res) => handleJsonResponse(res))
      .catch((err) => this.handleRedditError(err))
      .catch((err) => handleApiError(err, this.user));
  }

  /**
   * Do a url-encoded POST request on the api.
   * @param endpoint - the path to call
   * @param body - body as object
   */

  public async post(
    endpoint: string,
    body: { [key: string]: string | undefined },
  ): Promise<object> {
    const url = new URL("https://oauth.reddit.com");
    //url.pathname = "api/" + this.API_VERSION + "/" + endpoint;
    url.pathname = "api/" + endpoint;

    const accessToken = this.user.data.get("auth", "REDDIT_ACCESS_TOKEN");
    this.user.log.trace("POST", url.href);

    const cleanBody = Object.fromEntries(
      Object.entries(body).filter(([, v]) => v !== undefined),
    ) as { [key: string]: string };

    return await fetch(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: "Bearer " + accessToken,
        "User-Agent": this.user.data.get("app", "OAUTH_USERAGENT"),
      },
      body: new URLSearchParams(cleanBody),
    })
      .then((res) => handleJsonResponse(res))
      .catch((err) => this.handleRedditError(err))
      .catch((err) => handleApiError(err, this.user));
  }

  /**
   * Do a FormData POST request on the api.
   * @param endpoint - the path to call
   * @param body - body as object
   */

  public async postForm(endpoint: string, body: FormData): Promise<object> {
    const url = new URL("https://oauth.reddit.com");
    //url.pathname = "api/" + this.API_VERSION + "/" + endpoint;
    url.pathname = "api/" + endpoint;

    const accessToken = this.user.data.get("auth", "REDDIT_ACCESS_TOKEN");
    this.user.log.trace("POST", url.href);

    return await fetch(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: "Bearer " + accessToken,
        "User-Agent": this.user.data.get("app", "OAUTH_USERAGENT"),
      },
      body: body,
    })
      .then((res) => handleJsonResponse(res))
      .catch((err) => this.handleRedditError(err))
      .catch((err) => handleApiError(err, this.user));
  }

  /**
   * Handle api error
   *
   * Improve error message and rethrow it.
   * @param error - ApiResponseError
   */
  private async handleRedditError(error: ApiResponseError): Promise<object> {
    if (error.responseData) {
      const errors = error.responseData.json?.errors;
      if (errors?.length) {
        error.message +=
          ":" + errors.map((e: string[]) => e.join(": ")).join("; ");
      } else {
        switch (error.response?.status) {
          case 400:
            error.message +=
              "- 400: Request rejected. Please check the post and its attachments.";
            break;
          case 401:
            error.message +=
              "- 401: Authorization expired. Please reconnect your Reddit account.";
            break;
          case 403:
            error.message +=
              "- 403: Request refused. You may not have permission to post there.";
            break;
          case 404:
            error.message += "- 404: Requested resource could not be found.";
            break;
          case 429:
            error.message +=
              "- 429: Reddit is temporarily rate-limiting your requests. Please try again later.";
            break;
          default:
            error.message +=
              "- " +
              error.response?.status +
              ": Something went wrong while communicating with Reddit.";
        }
      }
    } else {
      if (error instanceof SyntaxError) {
        // response.json() Unexpected token < in JSON
        error.message += "- perhaps refresh your tokens";
      }
    }
    throw error;
  }
}
